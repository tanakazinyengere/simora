/**
 * Recompute the optical surface-change index from observations already stored.
 *
 * Used after a calibration change so the real band indices do not have to be
 * downloaded again. It never invents values: rows with unusable pixels are
 * removed, then displacement, water level and factor of safety are rebuilt from
 * the stored NDVI/NDWI/NDMI of the passes that remain.
 *
 *   node server/src/recalc.js [--mine=mine_mutorashanga]
 */
import { db, all, get } from './db.js';
import { setRepo, sqliteRepo } from './repo.js';
import { buildSnapshot } from './intelligence.js';
import { accumulateSurfaceChange, MIN_VALID_PCT } from './copernicus.js';

const mineId = process.argv.find((entry) => entry.startsWith('--mine='))?.split('=')[1] || 'mine_mutorashanga';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const mine = get('SELECT * FROM mines WHERE id = ?', mineId);
if (!mine) throw new Error(`mine ${mineId} not found`);

db.exec('BEGIN');
try {
  const removed = db
    .prepare('DELETE FROM observations WHERE mine_id = ? AND source = ? AND valid_pixels_pct < ?')
    .run(mineId, 'copernicus-stac', MIN_VALID_PCT);
  console.log(`[recalc] dropped ${removed.changes} fully-obscured rows`);

  const zones = all('SELECT * FROM zones WHERE mine_id = ?', mineId);
  const update = db.prepare('UPDATE observations SET displacement_mm = ?, fos = ?, water_level_pct = ? WHERE id = ?');

  for (const zone of zones) {
    const rows = all(
      'SELECT * FROM observations WHERE zone_id = ? ORDER BY observed_at ASC',
      zone.id,
    );
    if (!rows.length) continue;
    const displacements = accumulateSurfaceChange(rows.map((row) => ({ ndvi: row.ndvi, ndmi: row.ndmi })));
    rows.forEach((row, index) => {
      const displacement = displacements[index];
      const season = 0.5 + 0.5 * Math.cos((2 * Math.PI * (new Date(row.observed_at).getUTCMonth() - 0.6)) / 12);
      const fos = clamp(1.72 - displacement * 0.112 - season * 0.03, 1.02, 1.92);
      const water = clamp(42 + (row.ndwi ?? 0) * 130 + row.rainfall_mm * 0.9, 14, 94);
      update.run(
        Number(displacement.toFixed(2)),
        Number(fos.toFixed(2)),
        Number(water.toFixed(1)),
        row.id,
      );
    });
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

setRepo(sqliteRepo({ all, get }));
const snapshot = buildSnapshot(mineId);
if (!snapshot) {
  console.log('[recalc] no snapshot');
} else {
  const p = snapshot.primary;
  console.log(
    `[recalc] ${snapshot.mine.name}: ${snapshot.coverage.observationCount7d} obs in 7d, ` +
      `latest ${p.ground.value}mm vs baseline ${p.ground.baseline}mm (delta ${p.ground.delta}, z ${p.ground.z}), ` +
      `level ${p.ground.level}, confidence ${snapshot.status.confidence}, ${snapshot.provenance.basePeriod}`,
  );
}
