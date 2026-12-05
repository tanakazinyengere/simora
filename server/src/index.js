import express from 'express';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, get, run, db, nowIso, audit } from './db.js';
import { hashPassword, verifyPassword, sessionToken, parseCookies, cookieOptions } from './auth.js';
import { buildSnapshot, buildDetail } from './intelligence.js';
import { generateAnswer } from './ai.js';
import { seed } from './seed.js';
import { setRepo, sqliteRepo } from './repo.js';

const here = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 4000;

await seed();
setRepo(sqliteRepo({ all, get }));

app.use(express.json({ limit: '256kb' }));

function currentUser(req) {
  const token = parseCookies(req.headers.cookie || '').simora_session;
  if (!token) return null;
  const row = get(
    `SELECT s.token, s.expires_at, u.*, o.name AS organisation_name, o.plan AS organisation_plan
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN organisations o ON o.id = u.organisation_id
     WHERE s.token = ?`,
    token,
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE token = ?', token);
    return null;
  }
  return row;
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'unauthenticated' });
  req.user = user;
  next();
}

/** Every mine read is scoped to the user's organisation; platform owners see all. */
function ownedMine(req, res) {
  const mine = req.user.is_god
    ? get('SELECT * FROM mines WHERE id = ?', req.params.id)
    : get('SELECT * FROM mines WHERE id = ? AND organisation_id = ?', req.params.id, req.user.organisation_id);
  if (!mine) {
    res.status(404).json({ error: 'mine_not_found' });
    return null;
  }
  return mine;
}

function scopedMines(user) {
  return user.is_god
    ? all('SELECT * FROM mines ORDER BY rowid')
    : all('SELECT * FROM mines WHERE organisation_id = ? ORDER BY rowid', user.organisation_id);
}

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  name: user.full_name,
  initials: user.initials,
  jobTitle: user.job_title,
  role: user.role,
  god: Boolean(user.is_god),
  language: user.preferred_language,
  organisation: { id: user.organisation_id, name: user.organisation_name, plan: user.organisation_plan },
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'simora-api' }));

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'missing_credentials' });
  const user = get('SELECT * FROM users WHERE lower(email) = lower(?)', String(email).trim());
  if (!user || !(await verifyPassword(String(password), user.password_hash))) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const token = sessionToken();
  const expires = new Date(Date.now() + 14 * 86_400_000).toISOString();
  run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)', token, user.id, nowIso(), expires);
  res.cookie('simora_session', token, cookieOptions());
  audit(user.organisation_id, user.id, 'auth.login', 'user', user.id, null);
  const full = get(
    `SELECT u.*, o.name AS organisation_name, o.plan AS organisation_plan FROM users u
     JOIN organisations o ON o.id = u.organisation_id WHERE u.id = ?`,
    user.id,
  );
  res.json({ user: publicUser(full) });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, jobTitle } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'missing_fields' });
  if (String(password).length < 8) return res.status(400).json({ error: 'weak_password' });
  if (get('SELECT id FROM users WHERE lower(email) = lower(?)', String(email).trim())) {
    return res.status(409).json({ error: 'email_in_use' });
  }
  const org = get('SELECT * FROM organisations ORDER BY created_at LIMIT 1');
  if (!org) return res.status(503).json({ error: 'no_workspace' });
  const id = `usr_${Date.now().toString(36)}`;
  const initials = String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  run(
    `INSERT INTO users (id, email, password_hash, full_name, initials, job_title, organisation_id, role, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    id, String(email).trim(), await hashPassword(String(password)), String(name).trim(), initials,
    jobTitle || 'Operations', org.id, 'analyst', nowIso(),
  );
  run('INSERT INTO notification_preferences (user_id, alerts_enabled, weekly_summary) VALUES (?,?,?)', id, 1, 1);
  const token = sessionToken();
  const expires = new Date(Date.now() + 14 * 86_400_000).toISOString();
  run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)', token, id, nowIso(), expires);
  res.cookie('simora_session', token, cookieOptions());
  audit(org.id, id, 'auth.register', 'user', id, null);
  res.status(201).json({
    user: publicUser({
      id, email: String(email).trim(), full_name: String(name).trim(), initials,
      job_title: jobTitle || 'Operations', role: 'analyst', preferred_language: 'en',
      organisation_id: org.id, organisation_name: org.name, organisation_plan: org.plan,
    }),
  });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const token = parseCookies(req.headers.cookie || '').simora_session;
  if (token) run('DELETE FROM sessions WHERE token = ?', token);
  res.clearCookie('simora_session', { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'unauthenticated' });
  res.json({ user: publicUser(user) });
});

app.get('/api/mines', requireAuth, (req, res) => {
  const mines = scopedMines(req.user);
  res.json({
    mines: mines.map((mine) => {
      const snapshot = buildSnapshot(mine.id);
      return {
        id: mine.id,
        name: mine.name,
        location: mine.location,
        province: mine.province,
        type: mine.mine_type,
        commodity: mine.commodity,
        status: mine.operating_status,
        areaHa: mine.area_ha,
        summary: snapshot
          ? {
              headline: snapshot.headline.title,
              detail: snapshot.headline.detail,
              needsReview: snapshot.status.needsReview,
              zones: snapshot.coverage.zonesReporting,
              confidence: snapshot.status.confidence,
              priority: snapshot.status.monitoringPriority,
            }
          : null,
      };
    }),
  });
});

app.get('/api/mines/:id/intelligence', requireAuth, (req, res) => {
  if (!ownedMine(req, res)) return;
  const snapshot = buildSnapshot(req.params.id);
  if (!snapshot) return res.status(404).json({ error: 'no_intelligence' });
  res.json(snapshot);
});

app.get('/api/mines/:id/detail/:kind', requireAuth, (req, res) => {
  if (!ownedMine(req, res)) return;
  const allowed = ['ground', 'rainfall', 'environmental', 'water', 'slope', 'air', 'coverage'];
  if (!allowed.includes(req.params.kind)) return res.status(400).json({ error: 'unknown_detail' });
  const detail = buildDetail(req.params.id, req.params.kind, String(req.query.zone || ''));
  if (!detail) return res.status(404).json({ error: 'no_detail' });
  res.json(detail);
});

app.get('/api/mines/:id/records', requireAuth, (req, res) => {
  if (!ownedMine(req, res)) return;
  const rows = all('SELECT * FROM records WHERE mine_id = ? ORDER BY created_at DESC', req.params.id);
  res.json({
    records: rows.map((row) => ({ ...row, zoneId: row.zone_id, mine: req.params.id })),
  });
});

app.get('/api/records', requireAuth, (req, res) => {
  const rows = req.user.is_god
    ? all(`SELECT r.*, m.name AS mine_name FROM records r JOIN mines m ON m.id = r.mine_id ORDER BY r.created_at DESC`)
    : all(
        `SELECT r.*, m.name AS mine_name FROM records r JOIN mines m ON m.id = r.mine_id
         WHERE m.organisation_id = ? ORDER BY r.created_at DESC`,
        req.user.organisation_id,
      );
  res.json({ records: rows.map((row) => ({ ...row, zoneId: row.zone_id, mineName: row.mine_name })) });
});

app.post('/api/records', requireAuth, (req, res) => {
  const { mineId, kind, title, summary, zoneCode } = req.body || {};
  if (!mineId || !kind || !title) return res.status(400).json({ error: 'missing_fields' });
  if (!['Investigation', 'Report', 'Document'].includes(kind)) return res.status(400).json({ error: 'bad_kind' });
  const mine = req.user.is_god
    ? get('SELECT * FROM mines WHERE id = ?', mineId)
    : get('SELECT * FROM mines WHERE id = ? AND organisation_id = ?', mineId, req.user.organisation_id);
  if (!mine) return res.status(404).json({ error: 'mine_not_found' });
  const zone = zoneCode ? get('SELECT id FROM zones WHERE mine_id = ? AND code = ?', mineId, zoneCode) : null;
  const id = `rec_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const created = nowIso();
  run(
    `INSERT INTO records (id, mine_id, zone_id, kind, title, summary, status, assignee, pages, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, mineId, zone?.id || null, kind, title,
    summary || `Created from ${zoneCode || 'mine'} intelligence context.`,
    kind === 'Report' ? 'final' : 'open',
    req.user.full_name,
    kind === 'Report' ? 6 : null,
    req.user.full_name, created, created,
  );
  audit(req.user.organisation_id, req.user.id, 'record.create', kind, id, title);
  res.status(201).json({ record: get('SELECT * FROM records WHERE id = ?', id) });
});

app.post('/api/mine-setup', requireAuth, (req, res) => {
  const { name, location, latitude, longitude, documents } = req.body || {};
  if (!name || !location) return res.status(400).json({ error: 'missing_fields' });
  const id = `ms_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const created = nowIso();
  run(
    `INSERT INTO mine_setups (id, organisation_id, user_id, name, location, latitude, longitude, documents, status, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    id, req.user.organisation_id, req.user.id, name, location,
    latitude == null ? null : Number(latitude),
    longitude == null ? null : Number(longitude),
    documents ? String(documents) : null,
    'pending_review', created,
  );
  audit(req.user.organisation_id, req.user.id, 'mine_setup.submit', 'MineSetup', id, name);
  res.status(201).json({ ok: true, id, status: 'pending_review' });
});

app.patch('/api/records/:id', requireAuth, (req, res) => {
  const record = req.user.is_god
    ? get('SELECT * FROM records WHERE id = ?', req.params.id)
    : get(
        `SELECT r.* FROM records r JOIN mines m ON m.id = r.mine_id
         WHERE r.id = ? AND m.organisation_id = ?`,
        req.params.id, req.user.organisation_id,
      );
  if (!record) return res.status(404).json({ error: 'record_not_found' });
  const status = String(req.body?.status || '');
  if (!['open', 'in_review', 'closed', 'final'].includes(status)) {
    return res.status(400).json({ error: 'bad_status' });
  }
  run('UPDATE records SET status = ?, updated_at = ? WHERE id = ?', status, nowIso(), record.id);
  audit(req.user.organisation_id, req.user.id, 'record.update', record.kind, record.id, status);
  res.json({ record: get('SELECT * FROM records WHERE id = ?', record.id) });
});

app.get('/api/alerts', requireAuth, (req, res) => {
  const mines = scopedMines(req.user);
  const items = [];
  for (const mine of mines) {
    const snapshot = buildSnapshot(mine.id);
    if (!snapshot) continue;
    for (const alert of snapshot.alerts) {
      items.push({
        ...alert,
        mineId: mine.id,
        mineName: snapshot.mine.name,
        zoneCode: alert.zoneId ? alert.zoneId.split('_').pop() : null,
      });
    }
  }
  res.json({ alerts: items });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ results: [] });
  const results = [];
  const mines = scopedMines(req.user);
  for (const mine of mines) {
    if (`${mine.name} ${mine.location} ${mine.commodity}`.toLowerCase().includes(q)) {
      results.push({ type: 'Mine', label: mine.name, meta: `${mine.location} • ${mine.commodity}`, mineId: mine.id, view: 'overview' });
    }
    const zones = all('SELECT * FROM zones WHERE mine_id = ?', mine.id);
    for (const zone of zones) {
      if (`${zone.name} ${zone.code} ${zone.classification}`.toLowerCase().includes(q)) {
        results.push({ type: 'Zone', label: `${mine.name} — ${zone.name}`, meta: 'Monitored zone', mineId: mine.id, zone: zone.code, view: 'detail', detail: 'ground' });
      }
    }
    const records = all('SELECT * FROM records WHERE mine_id = ?', mine.id);
    for (const record of records) {
      if (`${record.title} ${record.kind}`.toLowerCase().includes(q)) {
        results.push({ type: 'Record', label: record.title, meta: `${record.kind} • ${mine.name}`, mineId: mine.id, view: 'records' });
      }
    }
    const snapshot = buildSnapshot(mine.id);
    if (!snapshot) continue;
    for (const alert of snapshot.alerts) {
      if (`${alert.title} ${alert.detail}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Observation', label: alert.title, meta: alert.detail, mineId: mine.id,
          zone: alert.zoneId ? alert.zoneId.split('_').pop() : null,
          view: 'detail', detail: alert.category === 'ground' ? 'ground' : alert.category,
        });
      }
    }
  }
  res.json({ results: results.slice(0, 20) });
});

app.post('/api/assistant', requireAuth, async (req, res) => {
  const { mineId, message, context = '' } = req.body || {};
  if (!mineId || !message) return res.status(400).json({ error: 'missing_fields' });
  const mine = req.user.is_god
    ? get('SELECT * FROM mines WHERE id = ?', mineId)
    : get('SELECT * FROM mines WHERE id = ? AND organisation_id = ?', mineId, req.user.organisation_id);
  if (!mine) return res.status(404).json({ error: 'mine_not_found' });
  const snapshot = buildSnapshot(mineId);
  if (!snapshot) return res.status(404).json({ error: 'no_intelligence' });

  const reply = await generateAnswer({ snapshot, question: String(message), context: String(context), env: process.env });

  let conversation = get(
    'SELECT * FROM conversations WHERE user_id = ? AND mine_id = ? ORDER BY created_at DESC LIMIT 1',
    req.user.id, mineId,
  );
  if (!conversation) {
    const id = `cnv_${Date.now().toString(36)}`;
    run('INSERT INTO conversations (id, user_id, mine_id, context, created_at) VALUES (?,?,?,?,?)',
      id, req.user.id, mineId, String(context), nowIso());
    conversation = { id };
  }
  run('INSERT INTO messages (id, conversation_id, role, text, evidence_json, created_at) VALUES (?,?,?,?,?,?)',
    `msg_${Date.now().toString(36)}u`, conversation.id, 'user', String(message), null, nowIso());
  run('INSERT INTO messages (id, conversation_id, role, text, evidence_json, created_at) VALUES (?,?,?,?,?,?)',
    `msg_${Date.now().toString(36)}a`, conversation.id, 'assistant', reply.text,
    JSON.stringify(reply.evidence), nowIso());

  res.json({ reply });
});

app.get('/api/account', requireAuth, (req, res) => {
  const prefs = get('SELECT * FROM notification_preferences WHERE user_id = ?', req.user.id);
  const members = all(
    `SELECT u.id, u.full_name, u.email, u.role, u.initials, u.job_title FROM users u
     WHERE u.organisation_id = ? ORDER BY u.created_at`,
    req.user.organisation_id,
  );
  const auditTrail = all(
    'SELECT * FROM audit_logs WHERE organisation_id = ? ORDER BY created_at DESC LIMIT 12',
    req.user.organisation_id,
  );
  res.json({
    user: publicUser(req.user),
    preferences: {
      alertsEnabled: Boolean(prefs?.alerts_enabled ?? 1),
      weeklySummary: Boolean(prefs?.weekly_summary ?? 1),
    },
    members: members.map((m) => ({ id: m.id, name: m.full_name, email: m.email, role: m.role, initials: m.initials, jobTitle: m.job_title })),
    audit: auditTrail,
  });
});

app.patch('/api/account/preferences', requireAuth, (req, res) => {
  const { alertsEnabled, weeklySummary } = req.body || {};
  run(
    'UPDATE notification_preferences SET alerts_enabled = ?, weekly_summary = ? WHERE user_id = ?',
    alertsEnabled ? 1 : 0, weeklySummary ? 1 : 0, req.user.id,
  );
  res.json({ ok: true });
});

const dist = join(here, '..', '..', 'web', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(join(dist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[api]', err);
  res.status(500).json({ error: 'server_error' });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  const address = server.address();
  console.log(`[simora] API listening on http://127.0.0.1:${address.port}`);
});
