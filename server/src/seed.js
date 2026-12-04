/**
 * Seed the SIMORA demonstration workspace.
 *
 * Two kinds of mine live here:
 *   1. Synthetic mines (Filabusi, Gwanda) with 400 days of deterministic daily
 *      records, so the demo is reproducible.
 *   2. Mutorashanga, which is `real: true`. Its observations are NOT generated
 *      here — they come from live Copernicus Sentinel-2 passes through
 *      `server/src/ingest.js`. Seeding only creates the mine and its zones.
 *
 * The writer is injected so the same definitions can seed local SQLite
 * (synchronous) or Turso (batched, asynchronous) without duplicating data.
 */
import { db, run, all, get, nowIso, isEmpty } from './db.js';
import { hashPassword } from './auth.js';

const DAY = 86_400_000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const ORG_ID = 'org_simora_mining';

export const GOD_EMAIL = 'tanakazinyengere2@gmail.com';
export const GOD_PASSWORD = 'QW12qw!@AS21';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const today = () => {
  const date = new Date();
  date.setUTCHours(6, 12, 0, 0);
  return date;
};

export const mines = [
  {
    id: 'mine_mutorashanga',
    name: 'Mutorashanga',
    location: 'Mutorashanga, Mashonaland West',
    province: 'Mashonaland West',
    mine_type: 'Open Pit',
    commodity: 'Lithium',
    licence_ref: 'MMCZ/LI/2024/018',
    latitude: -17.056,
    longitude: 30.553,
    area_ha: 412,
    // Half-width of the mine footprint used to place zones on the ground and
    // to size the Sentinel-2 sample windows.
    extent_km: 1.1,
    real: true,
    boundary: [
      [0.08, 0.1], [0.92, 0.08], [0.94, 0.9], [0.1, 0.92],
    ],
    zones: [
      { code: 'main_wall', name: 'Main wall', cls: 'extraction', area: 118, priority: 'P0', x: 0.68, y: 0.38, shape: [[0.52, 0.2], [0.82, 0.24], [0.84, 0.52], [0.55, 0.5]] },
      { code: 'north_wall', name: 'North wall', cls: 'geotechnical', area: 96, priority: 'P0', x: 0.4, y: 0.33, shape: [[0.24, 0.16], [0.52, 0.18], [0.52, 0.46], [0.22, 0.44]] },
      { code: 'south_sump', name: 'South sump', cls: 'water_management', area: 42, priority: 'P1', x: 0.55, y: 0.66, shape: [[0.38, 0.54], [0.7, 0.56], [0.72, 0.74], [0.4, 0.72]] },
      { code: 'rehab', name: 'Rehabilitation', cls: 'environmental_buffer', area: 74, priority: 'P2', x: 0.79, y: 0.75, shape: [[0.62, 0.58], [0.9, 0.6], [0.92, 0.86], [0.64, 0.84]] },
    ],
    operations: { fleetActive: 18, fleetTotal: 22, crusherLoad: 82, haulRoad: 'Open • dust control active', plant: 'Running', dustControl: true, shifts: 'Day shift' },
    scenario: { base: 0.78, trend: 0.0014, bumpZone: 'north_wall', bump: 2.55, bumpDays: 11 },
  },
  {
    id: 'mine_filabusi',
    name: 'Filabusi',
    location: 'Filabusi, Matabeleland South',
    province: 'Matabeleland South',
    mine_type: 'Open Pit',
    commodity: 'Gold',
    licence_ref: 'MMCZ/AU/2023/061',
    latitude: -20.32,
    longitude: 29.36,
    area_ha: 268,
    extent_km: 0.9,
    boundary: [[0.1, 0.08], [0.93, 0.12], [0.9, 0.88], [0.14, 0.9]],
    zones: [
      { code: 'main_wall', name: 'Main wall', cls: 'extraction', area: 84, priority: 'P0', x: 0.36, y: 0.34, shape: [[0.2, 0.18], [0.5, 0.2], [0.52, 0.5], [0.22, 0.48]] },
      { code: 'tailings', name: 'Tailings facility', cls: 'waste_tailings', area: 62, priority: 'P0', x: 0.68, y: 0.36, shape: [[0.56, 0.18], [0.86, 0.2], [0.88, 0.48], [0.58, 0.5]] },
      { code: 'south_sump', name: 'South sump', cls: 'water_management', area: 38, priority: 'P1', x: 0.4, y: 0.68, shape: [[0.24, 0.54], [0.54, 0.56], [0.56, 0.78], [0.26, 0.76]] },
      { code: 'plant', name: 'Processing plant', cls: 'processing', area: 22, priority: 'P2', x: 0.74, y: 0.7, shape: [[0.6, 0.56], [0.88, 0.58], [0.9, 0.82], [0.62, 0.8]] },
    ],
    operations: { fleetActive: 12, fleetTotal: 14, crusherLoad: 74, haulRoad: 'Open • water bowser active', plant: 'Running', dustControl: true, shifts: 'Day shift' },
    scenario: { base: 1.05, trend: 0.0009, bumpZone: 'tailings', bump: 0.95, bumpDays: 16 },
  },
  {
    id: 'mine_gwanda',
    name: 'Gwanda',
    location: 'Gwanda, Matabeleland South',
    province: 'Matabeleland South',
    mine_type: 'Underground',
    commodity: 'Gold',
    licence_ref: 'MMCZ/AU/2022/114',
    latitude: -20.94,
    longitude: 29.0,
    area_ha: 186,
    extent_km: 0.75,
    boundary: [[0.12, 0.1], [0.9, 0.1], [0.88, 0.86], [0.16, 0.9]],
    zones: [
      { code: 'access', name: 'Access corridor', cls: 'transportation', area: 26, priority: 'P1', x: 0.42, y: 0.28, shape: [[0.28, 0.14], [0.56, 0.16], [0.58, 0.4], [0.3, 0.38]] },
      { code: 'east_flank', name: 'East flank', cls: 'geotechnical', area: 54, priority: 'P0', x: 0.72, y: 0.42, shape: [[0.6, 0.24], [0.86, 0.26], [0.88, 0.56], [0.62, 0.54]] },
      { code: 'pit_floor', name: 'Pit floor', cls: 'extraction', area: 44, priority: 'P0', x: 0.38, y: 0.6, shape: [[0.22, 0.46], [0.52, 0.48], [0.54, 0.72], [0.24, 0.7]] },
      { code: 'west_bench', name: 'West bench', cls: 'geotechnical', area: 32, priority: 'P1', x: 0.74, y: 0.72, shape: [[0.6, 0.6], [0.88, 0.62], [0.9, 0.84], [0.62, 0.82]] },
    ],
    operations: { fleetActive: 9, fleetTotal: 10, crusherLoad: 68, haulRoad: 'Open • dewatering active', plant: 'Running', dustControl: false, shifts: 'Two shifts' },
    scenario: { base: 0.68, trend: 0.0005, bumpZone: 'pit_floor', bump: 0.4, bumpDays: 20 },
  },
];

/** Latitude/longitude of a zone centroid, derived from its normalised map position. */
export function zoneLatLon(mine, zone) {
  const kmPerDegLat = 111.32;
  const kmPerDegLon = 111.32 * Math.cos((mine.latitude * Math.PI) / 180);
  return {
    latitude: mine.latitude + (0.5 - zone.y) * (2 * mine.extent_km) / kmPerDegLat,
    longitude: mine.longitude + (zone.x - 0.5) * (2 * mine.extent_km) / kmPerDegLon,
  };
}

function seasonal(dayOfYear) {
  return clamp(0.5 + 0.5 * Math.cos((2 * Math.PI * (dayOfYear - 20)) / 365), 0, 1);
}

function recentRainPattern(days) {
  const pattern = [1.2, 0.4, 3.2, 0.8, 2.1, 0.2, 3.2];
  return Array.from({ length: days }, (_, i) => pattern[i % pattern.length]);
}

function seedRain(mineId, days) {
  const rand = mulberry32(hashString(`${mineId}-rain`));
  const start = new Date(today().getTime() - (days - 1) * DAY);
  const recent = recentRainPattern(7);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(start.getTime() + i * DAY);
    const season = seasonal(
      Math.floor((date - new Date(Date.UTC(date.getUTCFullYear(), 0, 0))) / DAY),
    );
    if (i >= days - 7) return recent[i - (days - 7)];
    const chance = 0.04 + 0.34 * season;
    if (rand() > chance) return 0;
    const intensity = 0.8 + 10 * season;
    return Number((-Math.log(Math.max(rand(), 0.02)) * intensity * 0.55).toFixed(2));
  });
}

function seedMine(w, mine, days = 400) {
  w.run(
    `INSERT INTO mines (id, organisation_id, name, location, province, mine_type, commodity, licence_ref, licence_status,
      latitude, longitude, area_ha, operating_status, boundary_json, operations_json, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    mine.id, ORG_ID, mine.name, mine.location, mine.province, mine.mine_type, mine.commodity,
    mine.licence_ref, 'verified', mine.latitude, mine.longitude, mine.area_ha, 'operating',
    JSON.stringify(mine.boundary), JSON.stringify(mine.operations), nowIso(),
  );

  const rain = seedRain(mine.id, days);
  const start = new Date(today().getTime() - (days - 1) * DAY);

  for (const [zoneIndex, zone] of mine.zones.entries()) {
    w.run(
      `INSERT INTO zones (id, mine_id, code, name, classification, area_ha, priority, display_order, map_x, map_y, shape_json)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      `${mine.id}_${zone.code}`, mine.id, zone.code, zone.name, zone.cls, zone.area,
      zone.priority, zoneIndex, zone.x, zone.y, JSON.stringify(zone.shape),
    );

    // Real-data mines get their observations from Copernicus ingestion.
    if (mine.real) continue;

    const rand = mulberry32(hashString(`${mine.id}-${zone.code}`));
    let water = 34 + rand() * 18;
    let dust = 38;
    const isBump = mine.scenario.bumpZone === zone.code;
    const pitFactor = zone.cls === 'extraction' || zone.cls === 'geotechnical' ? 1 : 0.75;

    for (let i = 0; i < days; i++) {
      const date = new Date(start.getTime() + i * DAY);
      const doy = Math.floor((date - new Date(Date.UTC(date.getUTCFullYear(), 0, 0))) / DAY);
      const season = seasonal(doy);
      const rainToday = rain[i];

      let displacement = mine.scenario.base + season * 0.42 + mine.scenario.trend * i + (rand() - 0.5) * 0.24;
      if (isBump && i >= days - mine.scenario.bumpDays) {
        const progress = (i - (days - mine.scenario.bumpDays)) / mine.scenario.bumpDays;
        displacement += mine.scenario.bump * Math.pow(progress, 1.35);
      }
      displacement *= pitFactor;
      if (zone.code === 'rehab') displacement *= 0.55;
      displacement = Math.max(0.05, displacement);

      water = clamp(water * 0.905 + rainToday * 2.6 + 0.32, 18, 93);
      dust = clamp(dust * 0.55 + (26 + (1 - clamp(rainToday / 6, 0, 1)) * 38 + rand() * 14) * 0.45, 12, 118);

      const ndvi = clamp(
        0.2 + 0.24 * season + (zone.code === 'rehab' ? 0.12 : 0) - (zone.cls === 'extraction' ? 0.05 : 0) + (rand() - 0.5) * 0.035,
        0.08, 0.72,
      );
      const ndwi = clamp((water - 50) / 220 + (rand() - 0.5) * 0.03, -0.35, 0.25);
      const ndmi = clamp(ndvi * 0.6 + rainToday * 0.012 + (rand() - 0.5) * 0.03, 0, 0.5);
      const temp = 19 + 8 * Math.cos((2 * Math.PI * (doy - 300)) / 365) + (rand() - 0.5) * 3 - rainToday * 0.25;
      const humidity = clamp(42 + season * 28 - rainToday * 1.2 + (rand() - 0.5) * 8, 22, 96);
      const wind = 8 + rand() * 12 - rainToday * 0.3;
      const windDeg = 290 + rand() * 55;
      const fos = clamp(1.72 - displacement * 0.112 - season * 0.03 + (rand() - 0.5) * 0.03, 1.02, 1.92);
      const seismic = 0.2 + rand() * 1.6 + (isBump ? 0.4 : 0);

      const cloud = rainToday > 0.1 ? 40 + rand() * 45 : 8 + rand() * 35;
      const valid = clamp(96 - cloud * 0.18 - rand() * 4, 62, 99);
      const sensor = i % 6 === 0 ? 'Sentinel-1' : 'Sentinel-2';

      w.run(
        `INSERT INTO observations (id, mine_id, zone_id, observed_at, sensor, valid_pixels_pct, cloud_pct,
          displacement_mm, rainfall_mm, ndvi, ndwi, ndmi, water_level_pct, dust_pm10, pm2_5, temp_c, humidity_pct,
          wind_kph, wind_deg, fos, seismic_mm_s, source)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        `obs_${mine.id}_${zone.code}_${i}`,
        mine.id, `${mine.id}_${zone.code}`, date.toISOString(), sensor,
        Number(valid.toFixed(1)), Number(cloud.toFixed(1)),
        Number(displacement.toFixed(2)), rainToday, Number(ndvi.toFixed(3)), Number(ndwi.toFixed(3)),
        Number(ndmi.toFixed(3)), Number(water.toFixed(1)), Number(dust.toFixed(0)),
        Number((dust * 0.45).toFixed(0)), Number(temp.toFixed(1)), Number(humidity.toFixed(0)),
        Number(wind.toFixed(0)), Number(windDeg.toFixed(0)), Number(fos.toFixed(2)), Number(seismic.toFixed(1)),
        'model',
      );
    }
  }
}

function seedRecords(w, mine) {
  const created = new Date(today().getTime() - 1 * DAY).toISOString();
  w.run(
    `INSERT INTO records (id, mine_id, zone_id, kind, title, summary, status, assignee, pages, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    `rec_${mine.id}_weekly`, mine.id, null, 'Report',
    `Weekly Ground Report — ${mine.name}`,
    'Weekly displacement, rainfall and slope-stability summary for review.',
    'final', 'J. Moyo', 6, 'J. Moyo', created, created,
  );
  const zone = mine.zones.find((z) => z.code === mine.scenario.bumpZone) || mine.zones[0];
  w.run(
    `INSERT INTO records (id, mine_id, zone_id, kind, title, summary, status, assignee, pages, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    `rec_${mine.id}_investigation`, mine.id, `${mine.id}_${zone.code}`, 'Investigation',
    `Investigation — ${zone.name} displacement`,
    `Review of movement against the established baseline in ${zone.name}.`,
    'in_review', 'J. Moyo', null, 'J. Moyo',
    new Date(today().getTime() - 2 * DAY).toISOString(),
    new Date(today().getTime() - 2 * DAY).toISOString(),
  );
}

export const PEOPLE = [
  { id: 'usr_moyo', email: 'j.moyo@simora.africa', name: 'J. Moyo', initials: 'JM', role: 'owner', title: 'Geotechnical Officer', god: 0 },
  { id: 'usr_ncube', email: 'a.ncube@simora.africa', name: 'A. Ncube', initials: 'AN', role: 'ehs_officer', title: 'EHS Officer', god: 0 },
  { id: 'usr_dube', email: 't.dube@simora.africa', name: 'T. Dube', initials: 'TD', role: 'operations_manager', title: 'Operations Manager', god: 0 },
  { id: 'usr_god', email: GOD_EMAIL, name: 'Tanaka Zinyengere', initials: 'TZ', role: 'owner', title: 'Platform Owner', god: 1 },
];

/**
 * Write the workspace through any writer exposing run/get/exec.
 * Password hashing is awaited by the caller (see `seed`).
 */
export async function seedWorkspace(w, { force = false } = {}) {
  const existing = force ? 0 : (() => {
    try {
      return w.get('SELECT COUNT(*) AS n FROM mines').n;
    } catch {
      return 0;
    }
  })();
  if (existing > 0) {
    console.log('[seed] database already populated; skipping');
    return;
  }

  w.exec(`
    DELETE FROM messages; DELETE FROM conversations; DELETE FROM records; DELETE FROM alerts;
    DELETE FROM observations; DELETE FROM zones; DELETE FROM mines; DELETE FROM sessions;
    DELETE FROM notification_preferences; DELETE FROM audit_logs; DELETE FROM users; DELETE FROM organisations;
  `);

  w.run(
    `INSERT INTO organisations (id, name, organisation_type, country_code, status, plan, created_at)
     VALUES (?,?,?,?,?,?,?)`,
    ORG_ID, 'Simora Mining Group', 'medium_scale_mining', 'ZW', 'active', 'Professional', nowIso(),
  );

  for (const person of PEOPLE) {
    const password = person.god ? GOD_PASSWORD : 'simora2026';
    w.run(
      `INSERT INTO users (id, email, password_hash, full_name, initials, job_title, organisation_id, role, created_at, is_god)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      person.id, person.email, await hashPassword(password), person.name, person.initials,
      person.title, ORG_ID, person.role, nowIso(), person.god,
    );
    w.run(
      `INSERT INTO notification_preferences (user_id, alerts_enabled, weekly_summary) VALUES (?,?,?)`,
      person.id, 1, 1,
    );
  }

  for (const mine of mines) {
    seedMine(w, mine);
    seedRecords(w, mine);
  }

  const synthetic = mines.filter((mine) => !mine.real);
  console.log(
    `[seed] workspace ready — ${mines.length} mines, ${synthetic.length * 4 * 400} modelled records; ` +
      `real mines awaiting Copernicus ingestion: ${mines.filter((m) => m.real).map((m) => m.name).join(', ')}`,
  );
}

function localWriter() {
  return { run, all, get, exec: (sql) => db.exec(sql) };
}

export async function seed({ force = false } = {}) {
  if (!force && !isEmpty()) {
    console.log('[seed] database already populated; skipping');
    return;
  }
  await seedWorkspace(localWriter(), { force: true });
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  await seed({ force: process.argv.includes('--force') });
  console.log('[seed] demo login: j.moyo@simora.africa / simora2026');
  console.log(`[seed] platform owner: ${GOD_EMAIL}`);
}
