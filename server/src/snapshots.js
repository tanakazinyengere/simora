/**
 * Materialise the intelligence engine output.
 *
 * The engine is deterministic and only changes when observations or records
 * change, so its output is computed once at ingest time and stored as JSON.
 * The Worker then serves the exact same payload with a single small read.
 * The maths is untouched — this is a materialised view, not a second engine.
 */
import { all, get } from './db.js';
import { setRepo, sqliteRepo } from './repo.js';
import { buildSnapshot, buildDetail } from './intelligence.js';

const KINDS = ['ground', 'rainfall', 'environmental', 'water', 'slope', 'air', 'coverage'];

export function buildSnapshotRows(mineId) {
  setRepo(sqliteRepo({ all, get }));
  const snapshot = buildSnapshot(mineId);
  if (!snapshot) return [];
  const generatedAt = new Date().toISOString();
  const rows = [
    { key: `${mineId}|snapshot`, payload: JSON.stringify(snapshot), generatedAt },
    {
      key: `${mineId}|summary`,
      payload: JSON.stringify({
        id: snapshot.mine.id,
        name: snapshot.mine.name,
        location: snapshot.mine.location,
        province: snapshot.mine.province,
        type: snapshot.mine.type,
        commodity: snapshot.mine.commodity,
        status: snapshot.mine.status,
        areaHa: snapshot.mine.areaHa,
        primaryZoneCode: snapshot.primary.zoneCode,
        primaryZoneLabel: snapshot.primary.zoneLabel,
        summary: {
          headline: snapshot.headline.title,
          detail: snapshot.headline.detail,
          needsReview: snapshot.status.needsReview,
          zones: snapshot.coverage.zonesReporting,
          confidence: snapshot.status.confidence,
          priority: snapshot.status.monitoringPriority,
        },
      }),
      generatedAt,
    },
  ];

  const zones = all('SELECT code FROM zones WHERE mine_id = ?', mineId);
  for (const kind of KINDS) {
    for (const zone of [...zones.map((entry) => entry.code), '']) {
      const detail = buildDetail(mineId, kind, zone);
      if (!detail) continue;
      rows.push({
        key: `${mineId}|detail|${kind}|${zone}`,
        payload: JSON.stringify(detail),
        generatedAt,
      });
    }
  }
  return rows;
}

export const INSERT_SNAPSHOT = `INSERT OR REPLACE INTO snapshots (key, payload, generated_at) VALUES (?,?,?)`;

/** Build and hand every snapshot row to a writer. Returns the row count. */
export function storeSnapshots(write) {
  const mineIds = all('SELECT id FROM mines').map((row) => row.id);
  let count = 0;
  for (const mineId of mineIds) {
    for (const row of buildSnapshotRows(mineId)) {
      write(row);
      count += 1;
    }
  }
  return count;
}
