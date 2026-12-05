PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  organisation_type TEXT NOT NULL DEFAULT 'medium_scale_mining',
  country_code TEXT NOT NULL DEFAULT 'ZW',
  status TEXT NOT NULL DEFAULT 'active',
  plan TEXT NOT NULL DEFAULT 'Professional',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  initials TEXT NOT NULL,
  job_title TEXT NOT NULL DEFAULT 'Operations',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  organisation_id TEXT NOT NULL REFERENCES organisations(id),
  role TEXT NOT NULL DEFAULT 'viewer',
  is_god INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mines (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL REFERENCES organisations(id),
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  province TEXT NOT NULL,
  mine_type TEXT NOT NULL,
  commodity TEXT NOT NULL,
  licence_ref TEXT NOT NULL,
  licence_status TEXT NOT NULL DEFAULT 'verified',
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  area_ha REAL NOT NULL,
  elevation_m REAL,
  operating_status TEXT NOT NULL DEFAULT 'operating',
  boundary_json TEXT NOT NULL,
  operations_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,
  mine_id TEXT NOT NULL REFERENCES mines(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  classification TEXT NOT NULL,
  area_ha REAL NOT NULL,
  priority TEXT NOT NULL DEFAULT 'P1',
  display_order INTEGER NOT NULL DEFAULT 0,
  map_x REAL NOT NULL,
  map_y REAL NOT NULL,
  shape_json TEXT NOT NULL,
  UNIQUE (mine_id, code)
);

-- One observation record per monitored zone per satellite pass.
CREATE TABLE IF NOT EXISTS observations (
  id TEXT PRIMARY KEY,
  mine_id TEXT NOT NULL REFERENCES mines(id) ON DELETE CASCADE,
  zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
  observed_at TEXT NOT NULL,
  sensor TEXT NOT NULL,
  valid_pixels_pct REAL NOT NULL DEFAULT 90,
  cloud_pct REAL NOT NULL DEFAULT 15,
  displacement_mm REAL NOT NULL,
  rainfall_mm REAL NOT NULL,
  ndvi REAL NOT NULL,
  ndwi REAL NOT NULL,
  ndmi REAL NOT NULL,
  water_level_pct REAL NOT NULL,
  dust_pm10 REAL NOT NULL,
  pm2_5 REAL NOT NULL,
  temp_c REAL NOT NULL,
  humidity_pct REAL NOT NULL,
  wind_kph REAL NOT NULL,
  wind_deg REAL NOT NULL,
  soil_moisture REAL,
  solar_mj REAL,
  sar_backscatter_db REAL,
  fos REAL NOT NULL,
  seismic_mm_s REAL NOT NULL,
  scene_id TEXT,
  source TEXT NOT NULL DEFAULT 'model',
  UNIQUE (zone_id, observed_at)
);

CREATE INDEX IF NOT EXISTS idx_obs_zone_date ON observations (zone_id, observed_at);
CREATE INDEX IF NOT EXISTS idx_obs_mine_date ON observations (mine_id, observed_at);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  mine_id TEXT NOT NULL REFERENCES mines(id) ON DELETE CASCADE,
  zone_id TEXT REFERENCES zones(id),
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  observation_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  mine_id TEXT NOT NULL REFERENCES mines(id) ON DELETE CASCADE,
  zone_id TEXT REFERENCES zones(id),
  kind TEXT NOT NULL CHECK (kind IN ('Investigation', 'Report', 'Document')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  assignee TEXT,
  pages INTEGER,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  mine_id TEXT NOT NULL REFERENCES mines(id),
  context TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  evidence_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  user_id TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);

-- Materialised engine output so the Worker serves intelligence in one small read.
CREATE TABLE IF NOT EXISTS snapshots (
  key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  generated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  alerts_enabled INTEGER NOT NULL DEFAULT 1,
  weekly_summary INTEGER NOT NULL DEFAULT 1
);

-- Mine setup requests submitted during onboarding. Reviewed before any
-- third-party mine data is exposed, to prevent data theft of random mines.
CREATE TABLE IF NOT EXISTS mine_setups (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  documents TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review',
  created_at TEXT NOT NULL
);
