/**
 * Repository boundary between the intelligence engine and storage.
 *
 * The engine needs six reads and nothing else. Keeping them behind this tiny
 * interface is what lets the exact same engine run on local SQLite (desktop /
 * ingest) and on Turso inside a Cloudflare Worker, where the libsql client is
 * asynchronous and the data is hydrated into memory per request.
 */

let active = null;

export function setRepo(repo) {
  active = repo;
}

export function repo() {
  if (!active) throw new Error('repository not initialised');
  return active;
}

/** SQLite-backed repository for the local API and the ingest CLI. */
export function sqliteRepo({ all, get }) {
  return {
    mine(id) {
      return get('SELECT * FROM mines WHERE id = ?', id);
    },
    zones(mineId) {
      return all('SELECT * FROM zones WHERE mine_id = ? ORDER BY display_order', mineId);
    },
    observationsByMine(mineId) {
      return all('SELECT * FROM observations WHERE mine_id = ? ORDER BY observed_at ASC', mineId);
    },
    observationsByZone(zoneId) {
      return all('SELECT * FROM observations WHERE zone_id = ? ORDER BY observed_at ASC', zoneId);
    },
    openAlerts(mineId, limit = 8) {
      return all(
        `SELECT * FROM alerts WHERE mine_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT ?`,
        mineId,
        limit,
      );
    },
    recordCounts(mineId) {
      return get(
        `SELECT
           SUM(CASE WHEN kind = 'Investigation' THEN 1 ELSE 0 END) AS investigations,
           SUM(CASE WHEN kind = 'Report' THEN 1 ELSE 0 END) AS reports,
           SUM(CASE WHEN kind = 'Document' THEN 1 ELSE 0 END) AS documents,
           COUNT(*) AS total
         FROM records WHERE mine_id = ?`,
        mineId,
      );
    },
  };
}
