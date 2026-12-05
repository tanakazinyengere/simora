import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, '..', 'data');
mkdirSync(dataDir, { recursive: true });

export const DB_PATH = process.env.SIMORA_DB || join(dataDir, 'simora.db');

export const db = new DatabaseSync(DB_PATH);
db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'));

/** Additive migrations for databases created before a column existed. */
function ensureColumn(table, column, ddl) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}
ensureColumn('users', 'is_god', 'is_god INTEGER NOT NULL DEFAULT 0');
ensureColumn('observations', 'scene_id', 'scene_id TEXT');
ensureColumn('observations', 'source', "source TEXT NOT NULL DEFAULT 'model'");
ensureColumn('observations', 'soil_moisture', 'soil_moisture REAL');
ensureColumn('observations', 'solar_mj', 'solar_mj REAL');
ensureColumn('observations', 'sar_backscatter_db', 'sar_backscatter_db REAL');
ensureColumn('mines', 'elevation_m', 'elevation_m REAL');

export const nowIso = () => new Date().toISOString();

/** Deterministic id helper so seeded records stay stable across reseeds. */
export const id = (prefix, ...parts) =>
  `${prefix}_${parts.join('_').toLowerCase().replace(/[^a-z0-9_]+/g, '-')}`;

export const all = (sql, ...params) => db.prepare(sql).all(...params);
export const get = (sql, ...params) => db.prepare(sql).get(...params);
export const run = (sql, ...params) => db.prepare(sql).run(...params);

export function audit(organisationId, userId, action, entity, entityId, detail = null) {
  run(
    'INSERT INTO audit_logs (id, organisation_id, user_id, action, entity, entity_id, detail, created_at) VALUES (?,?,?,?,?,?,?,?)',
    `aud_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    organisationId,
    userId,
    action,
    entity,
    entityId,
    detail,
    nowIso(),
  );
}

export function isEmpty() {
  return get('SELECT COUNT(*) AS n FROM mines').n === 0;
}
