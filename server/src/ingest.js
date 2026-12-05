/**
 * Ingest live Copernicus Sentinel-2 passes for a mine.
 *
 *   node server/src/ingest.js                     # Mutorashanga, local SQLite
 *   node server/src/ingest.js --days=90           # wider pass window
 *   node server/src/ingest.js --remote            # write to the Turso database
 *
 * Local mode prints a before/after table so the effect of the real passes on
 * the engine's baseline, anomaly and confidence figures is visible.
 */
import { db, all, get, run } from './db.js';
import { setRepo, sqliteRepo } from './repo.js';
import { buildSnapshot } from './intelligence.js';
import { ingestMine } from './copernicus.js';
import { createRemoteClient, QueuedWriter, toLibsqlArgs } from './remote.js';

const args = new Map(
  process.argv.slice(2).map((entry) => {
    const [key, value] = entry.replace(/^--/, '').split('=');
    return [key, value ?? 'true'];
  }),
);

const mineId = args.get('mine') || 'mine_mutorashanga';
const days = Number(args.get('days') || 90);
const remote = args.has('remote');
const limit = Number(args.get('limit') || 30);

function descriptorFromDb(id) {
  const mine = get('SELECT * FROM mines WHERE id = ?', id);
  if (!mine) throw new Error(`mine ${id} not found — run npm run seed first`);
  const zones = all('SELECT * FROM zones WHERE mine_id = ? ORDER BY display_order', id);
  return {
    id: mine.id,
    name: mine.name,
    latitude: mine.latitude,
    longitude: mine.longitude,
    area_ha: mine.area_ha,
    extent_km: Math.sqrt(mine.area_ha * 10_000) / 2000 + 0.05,
    zones: zones.map((zone) => ({
      code: zone.code,
      name: zone.name,
      area_ha: zone.area_ha,
      x: zone.map_x,
      y: zone.map_y,
    })),
  };
}

function fmt(value, digits = 2) {
  return typeof value === 'number' ? value.toFixed(digits) : String(value);
}

function summary(snapshot) {
  if (!snapshot) return null;
  return {
    zone: `${snapshot.primary.zoneLabel} (${snapshot.primary.zoneCode})`,
    observedAt: snapshot.primary.latest.observedAt,
    sensor: snapshot.primary.latest.sensor,
    baseline: snapshot.primary.ground.baseline,
    latest: snapshot.primary.ground.value,
    delta: snapshot.primary.ground.delta,
    z: snapshot.primary.ground.z,
    level: snapshot.primary.ground.level,
    fos: snapshot.primary.fos,
    confidence: snapshot.status.confidence,
    coverage: snapshot.coverage.percent,
    cloud: snapshot.primary.latest.cloud,
    validPixels: snapshot.primary.latest.validPixels,
    baselineDays: snapshot.provenance.basePeriod,
    needsReview: snapshot.status.needsReview,
  };
}

function printTable(before, after, rowsCount, passes) {
  console.log('');
  console.log(`  ${'figure'.padEnd(22)}${'before (modelled)'.padEnd(22)}${'after (real passes)'}`);
  console.log(`  ${'—'.repeat(64)}`);
  const line = (label, a, b) => console.log(`  ${label.padEnd(22)}${String(a).padEnd(22)}${String(b)}`);
  line('primary zone', before?.zone ?? '—', after?.zone ?? '—');
  line('latest pass', before ? before.observedAt.slice(0, 16) : '—', after ? after.observedAt.slice(0, 16) : '—');
  line('sensor', before?.sensor ?? '—', after?.sensor ?? '—');
  line('baseline (mm)', fmt(before?.baseline), fmt(after?.baseline));
  line('latest (mm)', fmt(before?.latest), fmt(after?.latest));
  line('delta vs baseline', fmt(before?.delta), fmt(after?.delta));
  line('z-score', fmt(before?.z), fmt(after?.z));
  line('level', before?.level ?? '—', after?.level ?? '—');
  line('factor of safety', before ? fmt(before.fos) : '—', after ? fmt(after.fos) : '—');
  line('cloud over zone', before ? `${fmt(before.cloud, 0)}%` : '—', after ? `${fmt(after.cloud, 0)}%` : '—');
  line('usable pixels', before ? `${fmt(before.validPixels, 0)}%` : '—', after ? `${fmt(after.validPixels, 0)}%` : '—');
  line('coverage', before ? `${fmt(before.coverage, 0)}%` : '—', after ? `${fmt(after.coverage, 0)}%` : '—');
  line('confidence', before?.confidence ?? '—', after?.confidence ?? '—');
  line('baseline window', before?.baselineDays ?? '—', after?.baselineDays ?? '—');
  line('zones needing review', before?.needsReview ?? '—', after?.needsReview ?? '—');
  console.log('');
  console.log(`  ${rowsCount} observation rows from ${passes} real Sentinel-2 passes.`);
  console.log('');
}

function insertLocal(rows) {
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM observations WHERE mine_id = ?').run(mineId);
    const statement = db.prepare(
      `INSERT OR REPLACE INTO observations (id, mine_id, zone_id, observed_at, sensor, valid_pixels_pct, cloud_pct,
        displacement_mm, rainfall_mm, ndvi, ndwi, ndmi, water_level_pct, dust_pm10, pm2_5, temp_c, humidity_pct,
        wind_kph, wind_deg, soil_moisture, solar_mj, fos, seismic_mm_s, sar_backscatter_db, scene_id, source)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    for (const row of rows) {
      statement.run(
        row.id, row.mineId, row.zoneId, row.observedAt, row.sensor, row.validPixels, row.cloud,
        row.displacement, row.rainfall, row.ndvi, row.ndwi, row.ndmi, row.water, row.pm10, row.pm25,
        row.temperature, row.humidity, row.windKph, row.windDeg, row.soilMoisture, row.solarMj, row.fos, row.seismic, row.sarBackscatter, row.sceneId, row.source,
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

async function insertRemote(rows) {
  const client = createRemoteClient();
  const writer = new QueuedWriter(client);
  writer.run('DELETE FROM observations WHERE mine_id = ?', mineId);
  for (const row of rows) {
    writer.run(
      `INSERT OR REPLACE INTO observations (id, mine_id, zone_id, observed_at, sensor, valid_pixels_pct, cloud_pct,
        displacement_mm, rainfall_mm, ndvi, ndwi, ndmi, water_level_pct, dust_pm10, pm2_5, temp_c, humidity_pct,
        wind_kph, wind_deg, soil_moisture, solar_mj, fos, seismic_mm_s, sar_backscatter_db, scene_id, source)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      row.id, row.mineId, row.zoneId, row.observedAt, row.sensor, row.validPixels, row.cloud,
      row.displacement, row.rainfall, row.ndvi, row.ndwi, row.ndmi, row.water, row.pm10, row.pm25,
      row.temperature, row.humidity, row.windKph, row.windDeg, row.soilMoisture, row.solarMj, row.fos, row.seismic, row.sarBackscatter, row.sceneId, row.source,
    );
  }
  const written = await writer.flush();
  return written;
}

async function main() {
  const mine = descriptorFromDb(mineId);
  setRepo(sqliteRepo({ all, get }));
  const before = summary(buildSnapshot(mineId));

  console.log(`[ingest] ${mine.name} — searching Sentinel-2 passes (last ${days} days)…`);
  const result = await ingestMine(mine, {
    days,
    passesLimit: limit,
    onProgress: (message) => console.log(`  · ${message}`),
  });
  console.log(
    `[ingest] ${result.passes.length} passes ${result.startDate} → ${result.endDate}; ` +
      `${result.weatherDays} weather days, ${result.airDays} air-quality days`,
  );

  if (remote) {
    const written = await insertRemote(result.rows);
    console.log(`[ingest] wrote ${written} rows to Turso`);
  } else {
    insertLocal(result.rows);
    const after = summary(buildSnapshot(mineId));
    printTable(before, after, result.rows.length, result.passes.length);
  }
}

main().catch((error) => {
  console.error('[ingest] failed:', error.message);
  process.exitCode = 1;
});
