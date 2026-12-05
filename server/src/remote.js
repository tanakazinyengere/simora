/**
 * Turso (libsql) access for the ingest CLI and the one-off bootstrap.
 *
 * The deployed API runs in a Cloudflare Worker, so its own client lives in
 * worker/src/store.js. This module is Node-only tooling: schema creation,
 * workspace seeding and pushing ingested observations to the hosted database.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';

const here = dirname(fileURLToPath(import.meta.url));

export function remoteConfig(env = process.env) {
  const url = env.TURSO_DATABASE_URL || 'libsql://simora-snashco.aws-ap-southeast-1.turso.io';
  const authToken = env.TURSO_AUTH_TOKEN;
  if (!authToken) {
    throw new Error(
      'TURSO_AUTH_TOKEN is not set. Put it in server/.env (never commit it) or export it in the shell.',
    );
  }
  return { url, authToken };
}

export function createRemoteClient(env = process.env) {
  return createClient(remoteConfig(env));
}

/** Split schema.sql into statements, dropping PRAGMAs Turso does not accept. */
export function schemaStatements() {
  const sql = readFileSync(join(here, 'schema.sql'), 'utf8');
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--') && !line.trim().toUpperCase().startsWith('PRAGMA'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

export async function ensureRemoteSchema(client) {
  const statements = schemaStatements();
  for (let index = 0; index < statements.length; index += 20) {
    await client.batch(statements.slice(index, index + 20), 'write');
  }
  return statements.length;
}

const toArg = (value) => {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === undefined) return null;
  return value;
};

/**
 * Writer that queues statements and flushes them as batched transactions.
 * It lets the synchronous seed/ingest code target an async database.
 */
export class QueuedWriter {
  constructor(client) {
    this.client = client;
    this.queue = [];
  }

  run(sql, ...params) {
    this.queue.push({ sql, args: params.map(toArg) });
  }

  exec(sql) {
    for (const statement of String(sql).split(';')) {
      const trimmed = statement.trim();
      if (trimmed) this.queue.push({ sql: trimmed, args: [] });
    }
  }

  get() {
    throw new Error('queued writer cannot answer queries');
  }

  all() {
    return [];
  }

  get size() {
    return this.queue.length;
  }

  async flush(chunk = 400) {
    let written = 0;
    while (this.queue.length) {
      const batch = this.queue.splice(0, chunk).map((entry) => ({ sql: entry.sql, args: entry.args || [] }));
      await this.client.batch(batch, 'write');
      written += batch.length;
    }
    return written;
  }
}

export const toLibsqlArgs = (values) => values.map(toArg);
