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

Create an account from the sign-in screen. Every registration joins the demo
organisation, so the three demonstration mines (Filabusi, Gwanda and the live
Mutorashanga pass) are available immediately. There is no shared demo login.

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
- **The assistant is retrieval + composition, with an optional CAIMEX layer.**
  Answers are always composed from the mine's computed snapshot, so the model
  can only explain numbers the platform holds. When `CAIMEX_API_KEY` is set,
  Ask SIMORA routes through CAIMEX (`CAIMEX_BASE_URL`, default
  `https://api.caimex.ai/v1`, model `CAIMEX_DEFAULT_MODEL`, default
  `caimex/auto`) and returns a polished reply; when it is missing or the
  gateway fails, the deterministic grounded answer is returned unchanged with
  `source: 'grounded'`. The UI labels which path produced each answer.
- **Storage is SQLite** (`node:sqlite`, no native build step) for a
  self-contained local application. The schema mirrors the specified relational
  model; moving to Postgres/PostGIS and object storage is a repository-layer
  change, and the geospatial columns would become real geometries.
- Forgot-password, email delivery and subscription billing are not implemented.

---

## Live Copernicus data (Mutorashanga)

Mutorashanga is no longer modelled. Its observation records are produced by
`server/src/copernicus.js` from real Sentinel-2 L2A passes:

1. **Search** — STAC (`earth-search.aws.element84.com`) for every scene over the
   mine footprint in the window, deduplicated to one pass per acquisition date.
2. **Read pixels** — a small window of the public Cloud-Optimised GeoTIFFs
   (`B03`, `B04`, `B08`, `B11`, `SCL`) covering the mine, opened with HTTP range
   requests. The mine centre is projected to the tile's UTM CRS in code.
3. **Per-zone statistics** — NDVI, NDWI, NDMI, usable-pixel share and cloud
   share are computed from the actual pixels inside each zone, with the SCL band
   masking shadow, cloud, cirrus and snow.
4. **Real weather** — rainfall, temperature, humidity and wind from the
   Open-Meteo historical archive; PM10/PM2.5 from the CAMS air-quality archive.

What Sentinel-2 cannot measure is geotechnical displacement. `displacement_mm`
for these rows is an **optical surface-change index in millimetres-equivalent**
derived from band differences between consecutive passes. It is documented as
such, and is not InSAR line-of-sight movement. FoS is still the model estimate
the engine has always used; water level is derived from measured NDWI and
rainfall. The provenance block in the UI reports the real pass count and this
limitation.

### Running it

```bash
npm run bootstrap          # local SQLite: seed + live ingestion (≈6 min)
npm run ingest             # re-ingest only, keep existing workspace
npm run push               # copy the local workspace to Turso for the Worker
npm run bootstrap:remote   # remote-only path: schema + seed + ingest in one go
```

The baseline window is reported from the data itself. With ~30 real passes the
engine's "30 most recent observations" spans roughly a quarter, so the UI reads
"90-day rolling baseline" rather than a hard-coded "30-day" claim.

## Deployment (Cloudflare Workers)

The API runs as a Cloudflare Worker (`worker/src/index.js`, Hono) against Turso,
with the same engine and the same routes as the local Express server. The
intelligence engine is shared: `server/src/repo.js` is the boundary, so the
synchronous engine runs over a per-request in-memory mirror of Turso.

- `wrangler.jsonc` — Worker entry, static assets from `web/dist`, SPA fallback.
- `npm run build` — builds the web client **and** bundles `worker/dist/worker.js`.
- Pushing to `master` triggers the Cloudflare Workers Build, which runs
  `npm run build` and deploys with `wrangler.jsonc`.

Required Cloudflare configuration (once):

- Secret `TURSO_AUTH_TOKEN` — Workers & Pages → simoka → Settings → Variables.
- `TURSO_DATABASE_URL` is set in `wrangler.jsonc` (`vars`).

A daily GitHub Action (`.github/workflows/ingest.yml`) refreshes the real passes
and publishes them to Turso. It needs the repository secret `TURSO_AUTH_TOKEN`.

## Accounts

| Account | Password | Access |
| --- | --- | --- |
| `tanakazinyengere2@gmail.com` | `QW12qw!@AS21` | Platform owner (`is_god`): every mine, every organisation |

Every newly registered account joins the demo organisation, so it sees the same
live Mutorashanga intelligence immediately. No shared demo credentials exist.

Passwords use PBKDF2-SHA256 (100,000 iterations) through WebCrypto, so the same
hash format works in Node and in the Worker.
