# SIMORA

Satellite intelligence for mining operations, risks and analytics. See the risk
before it becomes a disaster.

SIMORA reads satellite passes over a mine, compares every monitored zone against
its own 30-day baseline, and turns the change into evidence an operator can act
on. The interface follows a weather-style, single-scroll intelligence model: one
continuous Mine Overview, contextual detail for anything that matters, a spatial
exploration view, a grounded assistant, and records created from evidence.

This repository is the working application (not an artifact): a React client, an
Express API, a SQLite store and a deterministic intelligence engine.

## Run it

```bash
npm install
npm run dev
```

- App: http://127.0.0.1:5173
- API: http://127.0.0.1:4000

The API creates and seeds the database on first start. To rebuild the seed:

```bash
npm run seed            # seeds only if empty
node server/src/seed.js --force
```

Production build (the API serves `web/dist` when present):

```bash
npm run build
npm start               # http://127.0.0.1:4000
```

### Demo access

| User | Role | Password |
| --- | --- | --- |
| `j.moyo@simora.africa` | Geotechnical Officer | `simora2026` |
| `a.ncube@simora.africa` | EHS Officer | `simora2026` |
| `t.dube@simora.africa` | Operations Manager | `simora2026` |

New registrations join the demo organisation as an analyst.

## What is wired

| Layer | Implementation |
| --- | --- |
| Auth | scrypt password hashing, server-side sessions in httpOnly cookies |
| Tenancy | every mine, record and alert read is scoped to the user's organisation |
| Mine knowledge | organisations → mines → monitored zones → daily observation records |
| Intelligence | baselines, z-scores, velocity, acceleration, cumulative change, FoS, composite monitoring priority, confidence, data gaps |
| Alerts | derived from thresholds on computed indicators, never from the UI |
| Records | investigations, reports and documents created from an observation and kept linked to its mine and zone |
| Assistant | answers composed only from the mine's computed snapshot, with measured values, interpretation, limits and evidence chips |
| Audit | logins, record creation and status changes written to `audit_logs` |
| Graphics | interactive SVG trend/dual/bar charts, wind compass, FoS scale, coverage rings and a layered topographic site schematic |

## Intelligence engine

`server/src/intelligence.js` is the only place that produces numbers for the
client. Per zone it computes:

- **Baseline** — mean of the previous 29 daily observations (30-day rolling).
- **Delta and z-score** — current value against that baseline and its deviation.
- **Velocity** — least-squares slope of displacement over 14 days (mm/day).
- **Acceleration** — slope of the last 7 days minus the previous 7 (mm/day²).
- **Cumulative change** — displacement now minus displacement 30 days ago.
- **Factor of safety** — stored per observation; used as a review threshold
  (below 1.30 = caution), not as a prediction of failure.
- **Classification** — `normal`, `watch` or `anomaly`. An anomaly is never
  promoted to a confirmed hazard anywhere in the API or the UI.
- **Confidence** — from coverage, cloud, valid pixels and recency.
- **Monitoring priority** — a labelled 0–100 operational ordering of zones, with
  its drivers exposed, not a "safety score".

Missing data is surfaced as a coverage gap rather than treated as stability.

## API

All routes require a session except health and auth.

```
POST   /api/auth/login | /api/auth/register | /api/auth/logout
GET    /api/auth/me
GET    /api/mines
GET    /api/mines/:id/intelligence
GET    /api/mines/:id/detail/:kind?zone=code     kind: ground|rainfall|environmental|water|slope|air|coverage
GET    /api/mines/:id/records
GET    /api/records
POST   /api/records                              {mineId,kind,title,summary?,zoneCode?}
PATCH  /api/records/:id                          {status}
GET    /api/alerts
GET    /api/search?q=
POST   /api/assistant                            {mineId,message,context?}
GET    /api/account
PATCH  /api/account/preferences
```

## Layout

```
web/                     React + TypeScript + Tailwind client
  src/views/             Landing, Overview, Detail, MapView, Records
  src/components/        Logo, Splash, Charts, SiteMap, Sheets
  src/lib/api.ts         typed API client
server/
  src/schema.sql         relational schema
  src/seed.js            deterministic three-mine demonstration dataset
  src/intelligence.js    baselines, trends, classification, alerts, forecasts
  src/assistant.js       grounded question answering
  src/index.js           API, auth, tenancy, static hosting
docs/specs/              product, backend, intelligence and architecture specs
docs/reference/          original UI artifact exports
```

## Honest limits

- **Ingestion is seeded, not live.** The observation table is populated by a
  deterministic generator covering 400 days per zone. The intelligence engine
  reads stored records, so replacing the generator with a Copernicus STAC worker
  (Sentinel-1/2 discovery, COG clipping and index calculation) requires no change
  to the API or UI.
- **The site map is a schematic.** It is explicitly labelled as not a geographic
  map; no imagery is implied. Zone geometry is stored as normalised polygons.
- **The assistant is retrieval + composition, not an LLM.** It cannot state
  anything absent from the computed snapshot, which is the safety property the
  product needs, but it does not answer open-ended questions outside the
  taxonomy.
- **Storage is SQLite** (`node:sqlite`, no native build step) for a
  self-contained local application. The schema mirrors the specified relational
  model; moving to Postgres/PostGIS and object storage is a repository-layer
  change, and the geospatial columns would become real geometries.
- Forgot-password, email delivery and subscription billing are not implemented.
