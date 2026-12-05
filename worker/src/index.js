/**
 * SIMORA API on Cloudflare Workers.
 *
 * Same routes and JSON shapes as the local Express server, running against
 * Turso (libsql over HTTPS) with the intelligence engine unchanged.
 */
import { Hono } from 'hono';
import { setCookie, getCookie, deleteCookie } from 'hono/cookie';
import { generateAnswer } from '../../server/src/ai.js';
import { hashPassword, verifyPassword, sessionToken } from '../../server/src/auth.js';
import { getStore, invalidate } from './store.js';

const app = new Hono();

const publicUser = (user, organisation) => ({
  id: user.id,
  email: user.email,
  name: user.full_name,
  initials: user.initials,
  jobTitle: user.job_title,
  role: user.role,
  god: Boolean(user.is_god),
  language: user.preferred_language || 'en',
  organisation: {
    id: user.organisation_id,
    name: organisation?.name || 'Simora Mining Group',
    plan: organisation?.plan || 'Professional',
  },
});

async function loadUser(c, store) {
  const token = getCookie(c, 'simora_session');
  if (!token) return null;
  const session = store.session(token);
  if (!session) return null;
  const user = store.user(session.user_id);
  if (!user) return null;
  return { ...user, organisation_name: store.organisation(user.organisation_id)?.name, organisation_plan: store.organisation(user.organisation_id)?.plan };
}

function requireAuth(handler) {
  return async (c, next) => {
    const store = await getStore(c.env);
    const user = await loadUser(c, store);
    if (!user) return c.json({ error: 'unauthenticated' }, 401);
    c.set('store', store);
    c.set('user', user);
    return handler(c, next);
  };
}

function scopedMines(store, user) {
  return store.scopedMines(user);
}

async function ownedMine(c, store, user, id) {
  const mine = store.repo.mine(id);
  if (!mine) return null;
  if (!user.is_god && mine.organisation_id !== user.organisation_id) return null;
  return mine;
}

function cookieSettings(c) {
  const secure = new URL(c.req.url).protocol === 'https:';
  return { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 14 * 86_400, secure };
}

app.get('/api/health', (c) => c.json({ ok: true, service: 'simora-api', runtime: 'workers' }));

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!email || !password) return c.json({ error: 'missing_credentials' }, 400);

  const store = await getStore(c.env);
  const user = store.userByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return c.json({ error: 'invalid_credentials' }, 401);
  }
  const token = sessionToken();
  const now = new Date().toISOString();
  await store.addSession({
    token,
    user_id: user.id,
    created_at: now,
    expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
  });
  setCookie(c, 'simora_session', token, cookieSettings(c));
  await store.audit(user.organisation_id, user.id, 'auth.login', 'user', user.id, null);
  return c.json({ user: publicUser(user, store.organisation(user.organisation_id)) });
});

app.post('/api/auth/register', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!name || !email || !password) return c.json({ error: 'missing_fields' }, 400);
  if (password.length < 8) return c.json({ error: 'weak_password' }, 400);

  const store = await getStore(c.env);
  if (store.userByEmail(email)) return c.json({ error: 'email_in_use' }, 409);
  const org = store.firstOrganisation();
  if (!org) return c.json({ error: 'no_workspace' }, 503);

  const id = `usr_${Date.now().toString(36)}`;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const user = {
    id,
    email,
    password_hash: await hashPassword(password),
    full_name: name,
    initials,
    job_title: body.jobTitle || 'Operations',
    preferred_language: 'en',
    organisation_id: org.id,
    role: 'analyst',
    is_god: 0,
    created_at: new Date().toISOString(),
  };
  await store.addUser(user);
  await store.addPrefs(id);

  const token = sessionToken();
  await store.addSession({
    token,
    user_id: id,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
  });
  setCookie(c, 'simora_session', token, cookieSettings(c));
  await store.audit(org.id, id, 'auth.register', 'user', id, null);
  return c.json({ user: publicUser(user, org) }, 201);
});

app.post('/api/auth/logout', requireAuth(async (c) => {
  const token = getCookie(c, 'simora_session');
  if (token) await c.get('store').removeSession(token);
  deleteCookie(c, 'simora_session', { path: '/' });
  return c.json({ ok: true });
}));

/** Keep the record counters accurate without rebuilding the whole snapshot. */
function withRecordCounts(store, mineId, snapshot) {
  if (!snapshot) return null;
  snapshot.records = { ...snapshot.records, ...store.repo.recordCounts(mineId) };
  return snapshot;
}

async function readSnapshot(store, mineId) {
  const payload = await store.snapshot(`${mineId}|snapshot`);
  if (!payload) return null;
  return withRecordCounts(store, mineId, JSON.parse(payload));
}

app.get('/api/auth/me', async (c) => {
  const store = await getStore(c.env);
  const user = await loadUser(c, store);
  if (!user) return c.json({ error: 'unauthenticated' }, 401);
  return c.json({ user: publicUser(user, store.organisation(user.organisation_id)) });
});

app.get('/api/mines', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const mines = scopedMines(store, user);
  const summaries = new Map();
  for (const payload of await store.summaries()) {
    const parsed = JSON.parse(payload);
    summaries.set(parsed.id, parsed);
  }
  return c.json({
    mines: mines.map((mine) => {
      const cached = summaries.get(mine.id);
      return {
        id: mine.id,
        name: mine.name,
        location: mine.location,
        province: mine.province,
        type: mine.mine_type,
        commodity: mine.commodity,
        status: mine.operating_status,
        areaHa: mine.area_ha,
        summary: cached?.summary || null,
      };
    }),
  });
}));

app.get('/api/mines/:id/intelligence', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const id = c.req.param('id');
  if (!(await ownedMine(c, store, user, id))) return c.json({ error: 'mine_not_found' }, 404);
  const snapshot = await readSnapshot(store, id);
  if (!snapshot) return c.json({ error: 'no_intelligence' }, 404);
  return c.json(snapshot);
}));

app.get('/api/mines/:id/detail/:kind', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const id = c.req.param('id');
  if (!(await ownedMine(c, store, user, id))) return c.json({ error: 'mine_not_found' }, 404);
  const allowed = ['ground', 'rainfall', 'environmental', 'water', 'slope', 'air', 'coverage'];
  const kind = c.req.param('kind');
  if (!allowed.includes(kind)) return c.json({ error: 'unknown_detail' }, 400);
  const zone = String(c.req.query('zone') || '');
  let payload = await store.snapshot(`${id}|detail|${kind}|${zone}`);
  if (!payload) payload = await store.snapshot(`${id}|detail|${kind}|`);
  if (!payload) return c.json({ error: 'no_detail' }, 404);
  return c.json(JSON.parse(payload));
}));

app.get('/api/mines/:id/records', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const id = c.req.param('id');
  if (!(await ownedMine(c, store, user, id))) return c.json({ error: 'mine_not_found' }, 404);
  const rows = store.tables.records
    .filter((record) => record.mine_id === id)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return c.json({ records: rows.map((row) => ({ ...row, zoneId: row.zone_id, mine: id })) });
}));

app.get('/api/records', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const mines = scopedMines(store, user);
  const byId = new Map(mines.map((mine) => [mine.id, mine.name]));
  const rows = store
    .recordsFor(mines)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return c.json({
    records: rows.map((row) => ({ ...row, zoneId: row.zone_id, mineName: byId.get(row.mine_id) })),
  });
}));

app.post('/api/records', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const { mineId, kind, title, summary, zoneCode } = body;
  if (!mineId || !kind || !title) return c.json({ error: 'missing_fields' }, 400);
  if (!['Investigation', 'Report', 'Document'].includes(kind)) return c.json({ error: 'bad_kind' }, 400);
  const mine = await ownedMine(c, store, user, mineId);
  if (!mine) return c.json({ error: 'mine_not_found' }, 404);
  const zone = zoneCode ? store.repo.zones(mineId).find((entry) => entry.code === zoneCode) : null;
  const now = new Date().toISOString();
  const record = {
    id: `rec_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    mine_id: mineId,
    zone_id: zone?.id || null,
    kind,
    title,
    summary: summary || `Created from ${zoneCode || 'mine'} intelligence context.`,
    status: kind === 'Report' ? 'final' : 'open',
    assignee: user.full_name,
    pages: kind === 'Report' ? 6 : null,
    created_by: user.full_name,
    created_at: now,
    updated_at: now,
  };
  await store.addRecord(record);
  await store.audit(user.organisation_id, user.id, 'record.create', kind, record.id, title);
  return c.json({ record }, 201);
}));

app.post('/api/mine-setup', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const { name, location, latitude, longitude, documents } = body;
  if (!name || !location) return c.json({ error: 'missing_fields' }, 400);
  const now = new Date().toISOString();
  const setup = {
    id: `ms_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    organisation_id: user.organisation_id,
    user_id: user.id,
    name,
    location,
    latitude: latitude == null ? null : Number(latitude),
    longitude: longitude == null ? null : Number(longitude),
    documents: documents ? String(documents) : null,
    status: 'pending_review',
    created_at: now,
  };
  await store.addMineSetup(setup);
  await store.audit(user.organisation_id, user.id, 'mine_setup.submit', 'MineSetup', setup.id, name);
  return c.json({ ok: true, id: setup.id, status: 'pending_review' }, 201);
}));

app.patch('/api/records/:id', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const id = c.req.param('id');
  const record = store.tables.records.find((entry) => entry.id === id);
  if (!record) return c.json({ error: 'record_not_found' }, 404);
  const mine = await ownedMine(c, store, user, record.mine_id);
  if (!mine) return c.json({ error: 'record_not_found' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const status = String(body.status || '');
  if (!['open', 'in_review', 'closed', 'final'].includes(status)) return c.json({ error: 'bad_status' }, 400);
  await store.updateRecordStatus(record.id, status);
  await store.audit(user.organisation_id, user.id, 'record.update', record.kind, record.id, status);
  return c.json({ record: { ...record, status } });
}));

app.get('/api/alerts', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const items = [];
  for (const mine of scopedMines(store, user)) {
    const snapshot = await readSnapshot(store, mine.id);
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
  return c.json({ alerts: items });
}));

app.get('/api/search', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  if (!q) return c.json({ results: [] });
  const results = [];
  for (const mine of scopedMines(store, user)) {
    if (`${mine.name} ${mine.location} ${mine.commodity}`.toLowerCase().includes(q)) {
      results.push({ type: 'Mine', label: mine.name, meta: `${mine.location} • ${mine.commodity}`, mineId: mine.id, view: 'overview' });
    }
    for (const zone of store.repo.zones(mine.id)) {
      if (`${zone.name} ${zone.code} ${zone.classification}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Zone',
          label: `${mine.name} — ${zone.name}`,
          meta: 'Monitored zone',
          mineId: mine.id,
          zone: zone.code,
          view: 'detail',
          detail: 'ground',
        });
      }
    }
    for (const record of store.tables.records.filter((entry) => entry.mine_id === mine.id)) {
      if (`${record.title} ${record.kind}`.toLowerCase().includes(q)) {
        results.push({ type: 'Record', label: record.title, meta: `${record.kind} • ${mine.name}`, mineId: mine.id, view: 'records' });
      }
    }
    const snapshot = await readSnapshot(store, mine.id);
    if (!snapshot) continue;
    for (const alert of snapshot.alerts) {
      if (`${alert.title} ${alert.detail}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Observation',
          label: alert.title,
          meta: alert.detail,
          mineId: mine.id,
          zone: alert.zoneId ? alert.zoneId.split('_').pop() : null,
          view: 'detail',
          detail: alert.category === 'ground' ? 'ground' : alert.category,
        });
      }
    }
  }
  return c.json({ results: results.slice(0, 20) });
}));

app.post('/api/assistant', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const { mineId, message, context = '' } = body;
  if (!mineId || !message) return c.json({ error: 'missing_fields' }, 400);
  const mine = await ownedMine(c, store, user, mineId);
  if (!mine) return c.json({ error: 'mine_not_found' }, 404);
  const snapshot = await readSnapshot(store, mineId);
  if (!snapshot) return c.json({ error: 'no_intelligence' }, 404);

  const reply = await generateAnswer({ snapshot, question: String(message), context: String(context), env: c.env });
  let conversation = store.conversation(user.id, mineId);
  const now = new Date().toISOString();
  if (!conversation) {
    conversation = {
      id: `cnv_${Date.now().toString(36)}`,
      user_id: user.id,
      mine_id: mineId,
      context: String(context),
      created_at: now,
    };
    await store.addConversation(conversation);
  }
  await store.addMessage({
    id: `msg_${Date.now().toString(36)}u`,
    conversation_id: conversation.id,
    role: 'user',
    text: String(message),
    evidence_json: null,
    created_at: now,
  });
  await store.addMessage({
    id: `msg_${Date.now().toString(36)}a`,
    conversation_id: conversation.id,
    role: 'assistant',
    text: reply.text,
    evidence_json: JSON.stringify(reply.evidence),
    created_at: now,
  });
  return c.json({ reply });
}));

app.get('/api/account', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const prefs = store.prefs(user.id);
  return c.json({
    user: publicUser(user, store.organisation(user.organisation_id)),
    preferences: {
      alertsEnabled: Boolean(prefs?.alerts_enabled ?? 1),
      weeklySummary: Boolean(prefs?.weekly_summary ?? 1),
    },
    members: store.members(user.organisation_id).map((member) => ({
      id: member.id,
      name: member.full_name,
      email: member.email,
      role: member.role,
      initials: member.initials,
      jobTitle: member.job_title,
    })),
    audit: store.auditTrail(user.organisation_id),
  });
}));

app.patch('/api/account/preferences', requireAuth(async (c) => {
  const store = c.get('store');
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  await store.setPrefs(user.id, body.alertsEnabled, body.weeklySummary);
  return c.json({ ok: true });
}));

/* Static single-page app + client-side route fallback. */
app.get('*', async (c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'not_found' }, 404);
  const response = await c.env.ASSETS.fetch(c.req.raw);
  if (response.status !== 404) return response;
  const url = new URL(c.req.url);
  url.pathname = '/'; // Pages redirects /index.html, which would lose the address
  return c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw));
});

app.onError((error, c) => {
  console.error('[worker]', error.stack || error.message);
  const message = String(error.message || '');
  if (message.includes('Turso environment variables')) {
    return c.json({ error: 'database_not_configured', detail: message }, 503);
  }
  return c.json({ error: 'server_error', detail: message.slice(0, 200) }, 500);
});

export default app;
