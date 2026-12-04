/**
 * Publish the local workspace (schema, demo users, mines, real ingested
 * observations, records) to the Turso database the Worker reads.
 *
 * Run the local bootstrap first — this copies exactly what is in SQLite,
 * including the PBKDF2 password hashes, so sign-in works unchanged in the
 * deployed app.
 *
 *   node server/src/push.js
 */
import { all } from './db.js';
import { createRemoteClient, ensureRemoteSchema, QueuedWriter } from './remote.js';

const ORDER = [
  'organisations',
  'users',
  'sessions',
  'mines',
  'zones',
  'observations',
  'alerts',
  'records',
  'snapshots',
  'conversations',
  'messages',
  'notification_preferences',
  'audit_logs',
];

async function main() {
  const client = createRemoteClient();
  await ensureRemoteSchema(client);
  console.log('[push] Turso schema ready');

  const writer = new QueuedWriter(client);
  for (const table of [...ORDER].reverse()) writer.run(`DELETE FROM ${table}`);
  await writer.flush();

  let total = 0;
  for (const table of ORDER) {
    const rows = all(`SELECT * FROM ${table}`);
    if (!rows.length) {
      console.log(`[push] ${table}: 0`);
      continue;
    }
    const columns = Object.keys(rows[0]);
    const sql = `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
    for (const row of rows) writer.run(sql, ...columns.map((column) => row[column]));
    await writer.flush();
    total += rows.length;
    console.log(`[push] ${table}: ${rows.length}`);
  }

  console.log(`[push] ${total} rows published to Turso`);
}

main().catch((error) => {
  console.error('[push] failed:', error.message);
  process.exitCode = 1;
});
