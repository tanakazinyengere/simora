export type User = {
  id: string;
  email: string;
  name: string;
  initials: string;
  jobTitle: string;
  role: string;
  god?: boolean;
  language: string;
  organisation: { id: string; name: string; plan: string };
};

export type MineListItem = {
  id: string;
  name: string;
  location: string;
  province: string;
  type: string;
  commodity: string;
  status: string;
  areaHa: number;
  summary: {
    headline: string;
    detail: string;
    needsReview: number;
    zones: number;
    confidence: string;
    priority: number;
  } | null;
};

export type Change = {
  id: string;
  category: string;
  label: string;
  sub: string;
  value: string;
  sort: number;
};

export type ZoneSummary = {
  id: string;
  code: string;
  name: string;
  label: string;
  zoneLabel?: string;
  status: string;
  groundLabel?: string;
  fos: number | null;
  displacement: number | null;
  level: string;
  coverage: number;
};

export type Alert = {
  id: string;
  category: string;
  severity: 'review' | 'watch' | string;
  title: string;
  detail: string;
  zoneId: string | null;
  zoneLabel?: string;
  createdAt: string;
};

export type ForecastWindow = {
  key: string;
  label: string;
  ground: number;
  rain: number;
  temp: number | null;
  note: string;
};

export type Signal = {
  zoneId: string;
  code: string;
  label: string;
  zoneLabel?: string;
  name: string;
  x: number;
  y: number;
  shape: number[][];
  level: string;
  displacement: number;
  fos: number;
  groundDelta: number;
  rainfall: number;
};

export type Snapshot = {
  mine: {
    id: string;
    name: string;
    location: string;
    province: string;
    type: string;
    commodity: string;
    licence: string;
    licenceStatus: string;
    latitude: number;
    longitude: number;
    areaHa: number;
    status: string;
    boundary: number[][];
  };
  headline: { kicker: string; title: string; subject: string; detail: string; tone: string };
  status: {
    label: string;
    monitoringPriority: number;
    needsReview: number;
    confidence: string;
    asOf: string;
    dataAgeMinutes: number;
    evidence: string;
  };
  primary: {
    zoneId: string;
    zoneCode: string;
    zoneName: string;
    zoneLabel: string;
    ground: {
      value: number;
      baseline: number;
      delta: number;
      z: number;
      velocity: number;
      acceleration: number;
      cumulative: number;
      level: string;
    };
    rainfall: { last24: number; last7: number[]; weekTotal: number; baseline: number; delta: number };
    water: { level: number; baseline: number; delta: number; ndwi: number; ndwiDelta: number };
    vegetation: { ndvi: number; delta: number; ndmi: number; percentChange: number };
    air: { pm10: number; pm25: number; temperature: number; humidity: number; windKph: number; windDeg: number };
    fos: number;
    seismic: number;
    latest: { observedAt: string; sensor: string; validPixels: number; cloud: number };
    coverage: number;
    anomalyScore: number;
    confidence: string;
    series: { date: string; displacement: number; rainfall: number; ndvi: number; water: number; fos: number }[];
  };
  significantChanges: Change[];
  forecast: { reference: string; windows: ForecastWindow[]; week: ForecastWindow };
  weather: {
    temperature: number;
    condition: string;
    windKph: number;
    windDeg: number;
    humidity: number;
    pm10: number;
    pm25: number;
    rainfall24: number;
    waterLevel: number;
    dust: string;
    dustNote: string;
    temperatureTrend: string;
  };
  zones: ZoneSummary[];
  alerts: Alert[];
  coverage: {
    percent: number;
    zonesReporting: number;
    zonesTotal: number;
    sensorsOnline: number;
    observationCount7d: number;
    nextPass: string;
    lastPass: string;
  };
  operations: {
    fleetActive: number;
    fleetTotal: number;
    crusherLoad: number;
    haulRoad: string;
    plant: string;
    dustControl: boolean;
    shifts: string;
  };
  history: { key: string; label: string; movement: number; rainfall: number; water: number }[];
  records: { investigations: number; reports: number; documents: number; total: number };
  provenance: {
    source: string;
    observationDate: string;
    processingDate: string;
    coverage: string;
    basePeriod: string;
    limitations: string;
    humanReview: string;
  };
  signals: Signal[];
};

export type Detail = {
  mine: Snapshot['mine'];
  kind: string;
  meta: { key: string; label: string; unit: string; category: string };
  zone: { id: string; code: string; name: string; label: string; fos: number; coverage: number };
  headline: { value: number; unit: string; delta: number; level: string; note: string };
  metrics: {
    velocity: number;
    acceleration: number;
    cumulative: number;
    baseline: number;
    fos: number;
    ndvi: number;
    ndviDelta: number;
    water: number;
    rainfall7: number[];
    cloud: number;
    validPixels: number;
  };
  series: { date: string; value: number; secondary: number }[];
  interpretation: string;
  provenance: Snapshot['provenance'] & { sensor: string; observedAt: string; z: number };
  related: { id: string; title: string; sub: string; kind: string; zone: string }[];
};

export type RecordItem = {
  id: string;
  mine_id: string;
  zone_id: string | null;
  kind: 'Investigation' | 'Report' | 'Document';
  title: string;
  summary: string;
  status: string;
  assignee: string | null;
  pages: number | null;
  created_at: string;
  mineName?: string;
};

export type AssistantReply = {
  topic: string;
  text: string;
  reading: string;
  limits: string;
  evidence: { label: string; value: string }[];
  confidence: string;
  followUps: string[];
  generatedAt: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    ...init,
  });
  if (!response.ok) {
    let payload: { error?: string } = {};
    try {
      payload = await response.json();
    } catch {
      /* ignore */
    }
    const error = new Error(payload.error || `Request failed (${response.status})`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return (await response.json()) as T;
}

export const api = {
  me: () => request<{ user: User }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (payload: { name: string; email: string; password: string; jobTitle?: string }) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<{ ok: true }>('/api/auth/logout', { method: 'POST' }),
  mines: () => request<{ mines: MineListItem[] }>('/api/mines'),
  snapshot: (mineId: string) => request<Snapshot>(`/api/mines/${mineId}/intelligence`),
  detail: (mineId: string, kind: string, zone?: string) =>
    request<Detail>(`/api/mines/${mineId}/detail/${kind}${zone ? `?zone=${encodeURIComponent(zone)}` : ''}`),
  records: () => request<{ records: RecordItem[] }>('/api/records'),
  createRecord: (payload: { mineId: string; kind: string; title: string; summary?: string; zoneCode?: string }) =>
    request<{ record: RecordItem }>('/api/records', { method: 'POST', body: JSON.stringify(payload) }),
  mineSetup: (payload: { name: string; location: string; latitude?: number; longitude?: number; documents?: string }) =>
    request<{ ok: true; id: string; status: string }>('/api/mine-setup', { method: 'POST', body: JSON.stringify(payload) }),
  updateRecord: (id: string, status: string) =>
    request<{ record: RecordItem }>(`/api/records/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  alerts: () => request<{ alerts: (Alert & { mineId: string; mineName: string; zoneCode: string | null })[] }>('/api/alerts'),
  search: (q: string) =>
    request<{ results: { type: string; label: string; meta: string; mineId: string; zone?: string; view: string; detail?: string }[] }>(
      `/api/search?q=${encodeURIComponent(q)}`,
    ),
  ask: (payload: { mineId: string; message: string; context?: string }) =>
    request<{ reply: AssistantReply }>('/api/assistant', { method: 'POST', body: JSON.stringify(payload) }),
  account: () =>
    request<{
      user: User;
      preferences: { alertsEnabled: boolean; weeklySummary: boolean };
      members: { id: string; name: string; email: string; role: string; initials: string; jobTitle: string }[];
      audit: { id: string; action: string; entity: string; detail: string | null; created_at: string }[];
    }>('/api/account'),
  preferences: (payload: { alertsEnabled: boolean; weeklySummary: boolean }) =>
    request<{ ok: true }>('/api/account/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),
};

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) {
  return new Date(iso).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

export function relativeAge(iso: string) {
  const hours = Math.max(0, (Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min ago`;
  if (hours < 24) return `${Math.round(hours)}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function countdown(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'now';
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.round((diff % 3_600_000) / 60_000);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}
