/**
 * One-command workspace setup.
 *
 *   node server/src/bootstrap.js             # local SQLite: seed + live ingestion
 *   node server/src/bootstrap.js --remote    # Turso: schema + seed + live ingestion
 *   node server/src/bootstrap.js --remote --ingest-only
 *   node server/src/bootstrap.js --ingest-only
 */
import { db, all, get, run } from './db.js';
import { setRepo, sqliteRepo } from './repo.js';
import { buildSnapshot } from './intelligence.js';
import { seed, seedWorkspace, mines, ORG_ID } from './seed.js';
import { ingestMine, fetchElevation } from './copernicus.js';
import { storeSnapshots, INSERT_SNAPSHOT } from './snapshots.js';
import { createRemoteClient, ensureRemoteSchema, QueuedWriter } from './remote.js';

const args = new Set(process.argv.slice(2));
const remote = args.has('--remote');
const ingestOnly = args.has('--ingest-only');
const days = Number(process.argv.find((entry) => entry.startsWith('--days='))?.split('=')[1] || 90);

const INSERT_OBS = `INSERT OR REPLACE INTO observations (id, mine_id, zone_id, observed_at, sensor, valid_pixels_pct, cloud_pct,
  displacement_mm, rainfall_mm, ndvi, ndwi, ndmi, water_level_pct, dust_pm10, pm2_5, temp_c, humidity_pct,
  wind_kph, wind_deg, soil_moisture, solar_mj, fos, seismic_mm_s, sar_backscatter_db, scene_id, source)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;

const observationArgs = (row) => [
  row.id, row.mineId, row.zoneId, row.observedAt, row.sensor, row.validPixels, row.cloud,
  row.displacement, row.rainfall, row.ndvi, row.ndwi, row.ndmi, row.water, row.pm10, row.pm25,
  row.temperature, row.humidity, row.windKph, row.windDeg, row.soilMoisture, row.solarMj, row.fos, row.seismic, row.sarBackscatter, row.sceneId, row.source,
];

function descriptor(mine) {
  return {
    id: mine.id,
    name: mine.name,
    latitude: mine.latitude,
    longitude: mine.longitude,
    area_ha: mine.area_ha,
    extent_km: mine.extent_km,
    zones: mine.zones.map((zone) => ({
      code: zone.code,
      name: zone.name,
      area_ha: zone.area,
      x: zone.x,
      y: zone.y,
    })),
  };
}

async function ingestAll(write) {
  for (const mine of mines.filter((entry) => entry.real)) {
    console.log(`[bootstrap] ingesting live Sentinel-2 passes for ${mine.name}…`);
    const result = await ingestMine(descriptor(mine), {
      days,
      passesLimit: 30,
      onProgress: (message) => console.log(`  · ${message}`),
    });
    await write(result.rows);
    console.log(
      `[bootstrap] ${mine.name}: ${result.rows.length} rows from ${result.passes.length} real passes ` +
        `(${result.startDate} → ${result.endDate})`,
    );
  }
}

async function main() {
  if (!remote) {
    if (!ingestOnly) {
      await seed({ force: args.has('--force') });
      console.log('[bootstrap] modelled mines ready');
    }
    // Real elevation for every mine (Open-Meteo).
    for (const mine of mines) {
      const elevation = await fetchElevation(mine.latitude, mine.longitude);
      if (elevation != null) run('UPDATE mines SET elevation_m = ? WHERE id = ?', elevation, mine.id);
    }
    await ingestAll(async (rows) => {
      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM observations WHERE mine_id = ?').run('mine_mutorashanga');
        const statement = db.prepare(INSERT_OBS);
        for (const row of rows) statement.run(...observationArgs(row));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    });
    setRepo(sqliteRepo({ all, get }));
    const snapshotCount = storeSnapshots((row) =>
      run(INSERT_SNAPSHOT, row.key, row.payload, row.generatedAt),
    );
    console.log(`[bootstrap] materialised ${snapshotCount} snapshot payloads`);
    const snapshot = buildSnapshot('mine_mutorashanga');
    if (snapshot) {
      console.log(
        `[bootstrap] Mutorashanga: baseline ${snapshot.primary.ground.baseline}mm, latest ` +
          `${snapshot.primary.ground.value}mm, z ${snapshot.primary.ground.z}, ` +
          `confidence ${snapshot.status.confidence}, ${snapshot.provenance.basePeriod}`,
      );
    }
    return;
  }

  const client = createRemoteClient();
  const tables = await ensureRemoteSchema(client);
  console.log(`[bootstrap] Turso schema ready (${tables} statements)`);

  if (!ingestOnly) {
    const writer = new QueuedWriter(client);
    await seedWorkspace(writer, { force: true });
    const written = await writer.flush();
    console.log(`[bootstrap] seeded ${written} statements into Turso (${ORG_ID})`);
  }
  // Real elevation for every mine (Open-Meteo).
  for (const mine of mines) {
    const elevation = await fetchElevation(mine.latitude, mine.longitude);
    if (elevation != null) {
      const writer = new QueuedWriter(client);
      writer.run('UPDATE mines SET elevation_m = ? WHERE id = ?', elevation, mine.id);
      await writer.flush();
    }
  }

  await ingestAll(async (rows) => {
    const writer = new QueuedWriter(client);
    writer.run('DELETE FROM observations WHERE mine_id = ?', 'mine_mutorashanga');
    for (const row of rows) writer.run(INSERT_OBS, ...observationArgs(row));
    const written = await writer.flush();
    console.log(`[bootstrap] wrote ${written} observation statements`);
  });

  // Remote-only path rebuilds its snapshots in memory, then writes them.
  setRepo(sqliteRepo({ all, get }));
  const snapshotWriter = new QueuedWriter(client);
  const snapshotCount = storeSnapshots((row) =>
    snapshotWriter.run(INSERT_SNAPSHOT, row.key, row.payload, row.generatedAt),
  );
  await snapshotWriter.flush();
  console.log(`[bootstrap] materialised ${snapshotCount} snapshot payloads`);

  const counts = await client.execute(
    `SELECT (SELECT COUNT(*) FROM mines) AS mines,
            (SELECT COUNT(*) FROM observations) AS observations,
            (SELECT COUNT(*) FROM users) AS users`,
  );
  console.log('[bootstrap] Turso totals:', counts.rows[0]);
}

main().catch((error) => {
  console.error('[bootstrap] failed:', error.message);
  process.exitCode = 1;
});
