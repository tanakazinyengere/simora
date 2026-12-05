/**
 * In-memory mirror of the Turso database for the Cloudflare Worker.
 *
 * The intelligence engine is synchronous by design. Rather than rewriting its
 * maths for async storage, each request hydrates the small dataset from Turso
 * once (cached for 45 s per isolate), runs the unchanged engine against it,
 * and writes mutations through to Turso.
 */
import { createClient } from '@libsql/client/web';

const TABLES = [
  'organisations',
  'users',
  'sessions',
  'mines',
  'zones',
  'observations',
  'alerts',
  'records',
  'conversations',
  'messages',
  'notification_preferences',
  'audit_logs',
];

const CACHE_MS = 10 * 60_000;

let cache = null;
let cacheAt = 0;
let client = null;
let clientUrl = '';

/** One libsql client per isolate so HTTP connections are reused. */
function getClient(env) {
  if (!client || clientUrl !== env.TURSO_DATABASE_URL) {
    client = createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN });
    clientUrl = env.TURSO_DATABASE_URL;
  }
  return client;
}

const SNAPSHOT_MS = 5 * 60_000;
const snapshotCache = new Map();

export function invalidate() {
  cache = null;
  cacheAt = 0;
}

function toObjects(result) {
  const columns = result.columns || [];
  return (result.rows || []).map((row) => {
    const object = {};
    columns.forEach((column, index) => {
      object[column] = row[index];
    });
    return object;
  });
}

function createStore(client, tables) {
  const zonesByMine = new Map();
  const obsByMine = new Map();
  const obsByZone = new Map();
  for (const zone of tables.zones) {
    if (!zonesByMine.has(zone.mine_id)) zonesByMine.set(zone.mine_id, []);
    zonesByMine.get(zone.mine_id).push(zone);
  }
  for (const list of zonesByMine.values()) list.sort((a, b) => a.display_order - b.display_order);
  for (const row of tables.observations || []) {
    if (!obsByMine.has(row.mine_id)) obsByMine.set(row.mine_id, []);
    obsByMine.get(row.mine_id).push(row);
    if (!obsByZone.has(row.zone_id)) obsByZone.set(row.zone_id, []);
    obsByZone.get(row.zone_id).push(row);
  }
  const byTime = (a, b) => String(a.observed_at).localeCompare(String(b.observed_at));
  for (const list of obsByMine.values()) list.sort(byTime);
  for (const list of obsByZone.values()) list.sort(byTime);

  const repo = {
    mine: (id) => tables.mines.find((entry) => entry.id === id) || null,
    zones: (mineId) => zonesByMine.get(mineId) || [],
    observationsByMine: (mineId) => obsByMine.get(mineId) || [],
    observationsByZone: (zoneId) => obsByZone.get(zoneId) || [],
    openAlerts: (mineId, limit = 8) =>
      tables.alerts
        .filter((alert) => alert.mine_id === mineId && alert.status === 'open')
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, limit),
    recordCounts: (mineId) => {
      const rows = tables.records.filter((record) => record.mine_id === mineId);
      return {
        investigations: rows.filter((row) => row.kind === 'Investigation').length,
        reports: rows.filter((row) => row.kind === 'Report').length,
        documents: rows.filter((row) => row.kind === 'Document').length,
        total: rows.length,
      };
    },
  };

  const write = async (sql, args) => {
    try {
      await client.execute({ sql, args });
    } catch (error) {
      invalidate();
      throw error;
    }
  };

  const store = {
    tables,
    repo,
    /** Materialised engine payload for one key (snapshot / summary / detail). */
    async snapshot(key) {
      const hit = snapshotCache.get(key);
      if (hit && Date.now() - hit.at < SNAPSHOT_MS) return hit.value;
      const result = await client.execute({ sql: 'SELECT payload FROM snapshots WHERE key = ?', args: [key] });
      const value = result.rows?.[0]?.[0] ?? null;
      snapshotCache.set(key, { at: Date.now(), value });
      return value;
    },
    /** All summary payloads, used by the mine list. */
    async summaries() {
      const hit = snapshotCache.get('|summaries');
      if (hit && Date.now() - hit.at < SNAPSHOT_MS) return hit.value;
      const result = await client.execute(
        "SELECT payload FROM snapshots WHERE key LIKE '%|summary'",
      );
      const value = (result.rows || []).map((row) => row[0]);
      snapshotCache.set('|summaries', { at: Date.now(), value });
      return value;
    },
    session(token) {
      const session = tables.sessions.find((entry) => entry.token === token);
      if (!session) return null;
      if (new Date(session.expires_at).getTime() < Date.now()) return null;
      return session;
    },
    user(id) {
      return tables.users.find((entry) => entry.id === id) || null;
    },
    userByEmail(email) {
      return tables.users.find((entry) => String(entry.email).toLowerCase() === String(email).toLowerCase()) || null;
    },
    organisation(id) {
      return tables.organisations.find((entry) => entry.id === id) || null;
    },
    firstOrganisation() {
      return tables.organisations[0] || null;
    },
    scopedMines(user) {
      return user.is_god ? tables.mines : tables.mines.filter((mine) => mine.organisation_id === user.organisation_id);
    },
    recordsFor(mines) {
      const ids = new Set(mines.map((mine) => mine.id));
      return tables.records.filter((record) => ids.has(record.mine_id));
    },
    prefs(userId) {
      return tables.notification_preferences.find((entry) => entry.user_id === userId) || null;
    },
    members(organisationId) {
      return tables.users.filter((user) => user.organisation_id === organisationId);
    },
    auditTrail(organisationId) {
      return tables.audit_logs
        .filter((entry) => entry.organisation_id === organisationId)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, 12);
    },
    async addSession(session) {
      tables.sessions.push(session);
      await write('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)', [
        session.token,
        session.user_id,
        session.created_at,
        session.expires_at,
      ]);
    },
    async removeSession(token) {
      const index = tables.sessions.findIndex((entry) => entry.token === token);
      if (index >= 0) tables.sessions.splice(index, 1);
      await write('DELETE FROM sessions WHERE token = ?', [token]);
    },
    async addUser(user) {
      tables.users.push(user);
      await write(
        `INSERT INTO users (id, email, password_hash, full_name, initials, job_title, organisation_id, role, created_at, is_god)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [
          user.id,
          user.email,
          user.password_hash,
          user.full_name,
          user.initials,
          user.job_title,
          user.organisation_id,
          user.role,
          user.created_at,
          user.is_god,
        ],
      );
    },
    async addPrefs(userId) {
      tables.notification_preferences.push({ user_id: userId, alerts_enabled: 1, weekly_summary: 1 });
      await write('INSERT INTO notification_preferences (user_id, alerts_enabled, weekly_summary) VALUES (?,?,?)', [
        userId,
        1,
        1,
      ]);
    },
    async setPrefs(userId, alertsEnabled, weeklySummary) {
      const row = store.prefs(userId);
      if (row) {
        row.alerts_enabled = alertsEnabled ? 1 : 0;
        row.weekly_summary = weeklySummary ? 1 : 0;
      }
      await write('UPDATE notification_preferences SET alerts_enabled = ?, weekly_summary = ? WHERE user_id = ?', [
        alertsEnabled ? 1 : 0,
        weeklySummary ? 1 : 0,
        userId,
      ]);
    },
    async addMineSetup(setup) {
      if (!tables.mine_setups) tables.mine_setups = [];
      tables.mine_setups.push(setup);
      await write('CREATE TABLE IF NOT EXISTS mine_setups (id TEXT PRIMARY KEY, organisation_id TEXT NOT NULL, user_id TEXT NOT NULL, name TEXT NOT NULL, location TEXT NOT NULL, latitude REAL, longitude REAL, documents TEXT, status TEXT NOT NULL DEFAULT \'pending_review\', created_at TEXT NOT NULL)', []);
      await write(
        `INSERT INTO mine_setups (id, organisation_id, user_id, name, location, latitude, longitude, documents, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [
          setup.id,
          setup.organisation_id,
          setup.user_id,
          setup.name,
          setup.location,
          setup.latitude,
          setup.longitude,
          setup.documents,
          setup.status,
          setup.created_at,
        ],
      );
    },
    async addRecord(record) {
      tables.records.push(record);
      await write(
        `INSERT INTO records (id, mine_id, zone_id, kind, title, summary, status, assignee, pages, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          record.id,
          record.mine_id,
          record.zone_id,
          record.kind,
          record.title,
          record.summary,
          record.status,
          record.assignee,
          record.pages,
          record.created_by,
          record.created_at,
          record.updated_at,
        ],
      );
    },
    async updateRecordStatus(id, status) {
      const record = tables.records.find((entry) => entry.id === id);
      if (record) {
        record.status = status;
        record.updated_at = new Date().toISOString();
      }
      await write('UPDATE records SET status = ?, updated_at = ? WHERE id = ?', [status, new Date().toISOString(), id]);
    },
    async addConversation(conversation) {
      tables.conversations.push(conversation);
      await write('INSERT INTO conversations (id, user_id, mine_id, context, created_at) VALUES (?,?,?,?,?)', [
        conversation.id,
        conversation.user_id,
        conversation.mine_id,
        conversation.context,
        conversation.created_at,
      ]);
    },
    conversation(userId, mineId) {
      return (
        tables.conversations
          .filter((entry) => entry.user_id === userId && entry.mine_id === mineId)
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] || null
      );
    },
    async addMessage(message) {
      tables.messages.push(message);
      await write('INSERT INTO messages (id, conversation_id, role, text, evidence_json, created_at) VALUES (?,?,?,?,?,?)', [
        message.id,
        message.conversation_id,
        message.role,
        message.text,
        message.evidence_json,
        message.created_at,
      ]);
    },
    async audit(organisationId, userId, action, entity, entityId, detail = null) {
      const entry = {
        id: `aud_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        organisation_id: organisationId,
        user_id: userId,
        action,
        entity,
        entity_id: entityId,
        detail,
        created_at: new Date().toISOString(),
      };
      tables.audit_logs.push(entry);
      await write(
        'INSERT INTO audit_logs (id, organisation_id, user_id, action, entity, entity_id, detail, created_at) VALUES (?,?,?,?,?,?,?,?)',
        [entry.id, organisationId, userId, action, entity, entityId, detail, entry.created_at],
      );
    },
  };
  return store;
}

export async function getStore(env, { fresh = false } = {}) {
  if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
    throw new Error('Turso environment variables are missing (TURSO_DATABASE_URL, TURSO_AUTH_TOKEN)');
  }
  if (!fresh && cache && Date.now() - cacheAt < CACHE_MS) return cache;

  const db = getClient(env);
  const queries = TABLES.map((table) => `SELECT * FROM ${table}`);
  let results;
  try {
    results = await db.batch(queries, 'read');
  } catch (error) {
    // One retry: a cold HTTP connection to Turso occasionally fails to open.
    results = await db.batch(queries, 'read');
  }
  const tables = {};
  TABLES.forEach((table, index) => {
    tables[table] = toObjects(results[index]);
  });
  cache = createStore(db, tables);
  cacheAt = Date.now();
  return cache;
}
