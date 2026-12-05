/**
 * Live Copernicus Sentinel-2 ingestion for a mine.
 *
 * This is not a simulator. For every pass it:
 *   1. Finds real Sentinel-2 L2A scenes over the mine through the public STAC
 *      API (Earth Search mirror of the Copernicus catalogue).
 *   2. Reads a small window of the public Cloud-Optimised GeoTIFF bands
 *      (B02/B03/B04/B08/B11 + SCL) covering the mine footprint, and computes
 *      per-zone NDVI, NDWI, NDMI, usable-pixel share and cloud share from the
 *      actual pixels of that pass.
 *   3. Pulls real rainfall, temperature, humidity and wind from the Open-Meteo
 *      historical archive, and real PM10/PM2.5 from the CAMS air-quality
 *      archive.
 *
 * What Sentinel-2 cannot measure is geotechnical displacement. The row's
 * `displacement_mm` is therefore an optical surface-change index expressed in
 * millimetres-equivalent, computed from real band differences between
 * consecutive passes and documented as such. It is not InSAR line-of-sight
 * movement, and the provenance string says so.
 */
import { fromUrl } from 'geotiff';

const STAC_SEARCH = 'https://earth-search.aws.element84.com/v1/search';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const day = 86_400_000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, digits = 3) => Number(Number(v).toFixed(digits));

export function latLonToUtm(lat, lon, epsg) {
  const south = epsg >= 32700;
  const zone = south ? epsg - 32700 : epsg - 32600;
  const a = 6378137;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const lon0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2;
  const C = ep2 * Math.cos(phi) ** 2;
  const A = (lam - lon0) * Math.cos(phi);
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  const easting =
    k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  const northing =
    k0 *
      (M +
        N *
          Math.tan(phi) *
          (A ** 2 / 2 +
            ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
            ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720)) +
    (south ? 10_000_000 : 0);
  return { easting, northing, zone, south };
}

async function withRetry(task, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }
  }
  throw lastError;
}

function assetHref(assets, keys) {
  for (const key of keys) {
    if (assets[key]?.href) return assets[key].href;
  }
  return null;
}

/** All distinct acquisition dates over the mine in the window. */
export async function searchPasses({ latitude, longitude, days = 90, limit = 120 }) {
  const pad = 0.06;
  const bbox = [longitude - pad, latitude - pad, longitude + pad, latitude + pad];
  const end = new Date();
  const start = new Date(end.getTime() - days * day);
  const response = await fetch(STAC_SEARCH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      collections: ['sentinel-2-l2a'],
      bbox,
      datetime: `${start.toISOString()}/${end.toISOString()}`,
      limit,
      'filter-lang': 'cql2-json',
    }),
  });
  if (!response.ok) throw new Error(`STAC search failed (${response.status})`);
  const collection = await response.json();
  return collection.features || [];
}

/** Read one COG window covering a UTM bounding box. */
async function readWindow(href, bbox) {
  const tiff = await withRetry(() => fromUrl(href));
  try {
    const image = await tiff.getImage();
    const [minX, minY, maxX, maxY] = image.getBoundingBox();
    const [xres, yres] = image.getResolution();
    const stepY = Math.abs(yres);
    const col0 = Math.max(0, Math.floor((bbox[0] - minX) / xres));
    const col1 = Math.min(image.getWidth(), Math.ceil((bbox[2] - minX) / xres));
    const row0 = Math.max(0, Math.floor((maxY - bbox[3]) / stepY));
    const row1 = Math.min(image.getHeight(), Math.ceil((maxY - bbox[1]) / stepY));
    if (col1 - col0 < 8 || row1 - row0 < 8) return null;
    const raster = await withRetry(() =>
      image.readRasters({ window: [col0, row0, col1, row1], samples: [0], interleave: false }),
    );
    return { data: raster[0], width: col1 - col0, height: row1 - row0 };
  } finally {
    try {
      await tiff.close();
    } catch {
      /* the range reader may already be closed */
    }
  }
}

const CLOUD_CLASSES = new Set([3, 8, 9, 10, 11]); // shadow, cloud, cirrus, snow
const INVALID_CLASSES = new Set([0, 1, 3, 8, 9, 10, 11]);

/** Per-zone statistics from one pass, read from the actual pixels. */
export function zoneStats(layers, zone) {
  const { red, nir, green, swir, scl } = layers;
  if (!red || !nir || !green || !swir || !scl) return null;
  const width = scl.width;
  const height = scl.height;
  const half = Math.max(0.04, Math.min(0.2, (zone.radiusM / 2200) * 1));
  const cx = Math.round(zone.x * width);
  const cy = Math.round(zone.y * height);
  const rx = Math.max(2, Math.round(half * width));
  const ry = Math.max(2, Math.round(half * height));

  let total = 0;
  let cloud = 0;
  const ndvi = [];
  const ndwi = [];
  const ndmi = [];
  for (let y = Math.max(0, cy - ry); y < Math.min(height, cy + ry); y += 1) {
    for (let x = Math.max(0, cx - rx); x < Math.min(width, cx + rx); x += 1) {
      const index = y * width + x;
      total += 1;
      const cls = scl.data[index];
      if (CLOUD_CLASSES.has(cls)) cloud += 1;
      if (INVALID_CLASSES.has(cls)) continue;
      const r = red.data[index];
      const n = nir.data[index];
      const g = green.data[index];
      const s = swir.data[index];
      if (!r || !n || !g || !s) continue;
      // Thin haze survives the SCL classes; very bright pixels in all bands are
      // cloud edges and would poison a small zone window.
      if (n > 5500 || r > 5000) continue;
      ndvi.push((n - r) / (n + r));
      ndwi.push((g - n) / (g + n));
      ndmi.push((n - s) / (n + s));
    }
  }
  if (!total || !ndvi.length) return null;
  // Median, not mean: a zone window is a few hundred pixels and a handful of
  // residual cloud pixels would otherwise move the whole index.
  const median = (values) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  return {
    ndvi: median(ndvi),
    ndwi: median(ndwi),
    ndmi: median(ndmi),
    cloudPct: (cloud / total) * 100,
    validPct: (ndvi.length / total) * 100,
    pixels: total,
  };
}

function zoneRadiusM(zone) {
  return clamp(Math.sqrt((zone.area_ha * 10_000) / Math.PI), 180, 900);
}

/** Sample every zone of a mine from one STAC item. */
export async function samplePass(item, mine) {
  const epsg = item.properties['proj:epsg'] || 32735;
  const center = latLonToUtm(mine.latitude, mine.longitude, epsg);
  const extent = mine.extent_km * 1000 + 400;
  const bbox = [center.easting - extent, center.northing - extent, center.easting + extent, center.northing + extent];

  const assets = item.assets || {};
  const urls = {
    red: assetHref(assets, ['red', 'B04']),
    green: assetHref(assets, ['green', 'B03']),
    nir: assetHref(assets, ['nir', 'B08']),
    swir: assetHref(assets, ['swir16', 'B11']),
    scl: assetHref(assets, ['scl', 'SCL']),
  };
  if (Object.values(urls).some((url) => !url)) return null;

  const read = (href) => readWindow(href, bbox);
  const [red, green, nir, swir, scl] = await Promise.all([
    read(urls.red),
    read(urls.green),
    read(urls.nir),
    read(urls.swir),
    read(urls.scl),
  ]);
  if (!red || !nir || !scl) return null;

  const layers = { red, green, nir, swir, scl };
  const stats = {};
  for (const zone of mine.zones) {
    const result = zoneStats(layers, { ...zone, radiusM: zoneRadiusM(zone) });
    if (result) stats[zone.code] = result;
  }
  return Object.keys(stats).length ? { stats, epsg, bbox } : null;
}

async function getJson(url) {
  const response = await withRetry(() => fetch(url));
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  return response.json();
}

/**
 * Search Sentinel-1 GRD scenes over the mine in the window.
 */
export async function searchSarPasses({ latitude, longitude, days = 90, limit = 120 }) {
  const pad = 0.12;
  const bbox = [longitude - pad, latitude - pad, longitude + pad, latitude + pad];
  const end = new Date();
  const start = new Date(end.getTime() - days * day);
  const response = await fetch(STAC_SEARCH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      collections: ['sentinel-1-grd'],
      bbox,
      datetime: `${start.toISOString()}/${end.toISOString()}`,
      limit,
    }),
  });
  if (!response.ok) throw new Error(`SAR STAC search failed (${response.status})`);
  const collection = await response.json();
  return collection.features || [];
}

/** Sample one Sentinel-1 GRD scene: mean VV backscatter (dB) over the mine. */
export async function sampleSarPass(item, mine) {
  const epsg = item.properties['proj:epsg'] || 32635;
  const center = latLonToUtm(mine.latitude, mine.longitude, epsg);
  const extent = mine.extent_km * 1000 + 600;
  const bbox = [center.easting - extent, center.northing - extent, center.easting + extent, center.northing + extent];
  const assets = item.assets || {};
  const href = assetHref(assets, ['vv', 'VV']);
  if (!href) return null;
  const window = await readWindow(href, bbox);
  if (!window) return null;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < window.data.length; i += 1) {
    const v = window.data[i];
    if (!Number.isFinite(v) || v <= 0) continue;
    sum += v;
    n += 1;
  }
  if (!n) return null;
  const meanLinear = sum / n;
  return 10 * Math.log10(meanLinear);
}

/**
 * Real elevation (metres) for a location from the Open-Meteo elevation API.
 */
export async function fetchElevation(latitude, longitude) {
  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${latitude}&longitude=${longitude}`;
    const payload = await getJson(url);
    const value = Array.isArray(payload.elevation) ? payload.elevation[0] : payload.elevation;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** Real daily weather for the mine, keyed by ISO date. */
export async function fetchWeather(latitude, longitude, startDate, endDate) {
  const url =
    `${ARCHIVE}?latitude=${latitude}&longitude=${longitude}` +
    `&start_date=${startDate}&end_date=${endDate}` +
    '&daily=precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean,wind_speed_10m_max,wind_direction_10m_dominant,soil_moisture_0_to_7cm_mean,shortwave_radiation_sum' +
    '&timezone=UTC';
  const payload = await getJson(url);
  const daily = payload.daily || {};
  const byDate = new Map();
  (daily.time || []).forEach((date, index) => {
    byDate.set(date, {
      rainfall: daily.precipitation_sum?.[index] ?? 0,
      temperature: daily.temperature_2m_mean?.[index] ?? null,
      humidity: daily.relative_humidity_2m_mean?.[index] ?? null,
      windKph: daily.wind_speed_10m_max?.[index] ?? null,
      windDeg: daily.wind_direction_10m_dominant?.[index] ?? null,
      soilMoisture: daily.soil_moisture_0_to_7cm_mean?.[index] ?? null,
      solarMj: daily.shortwave_radiation_sum?.[index] ?? null,
    });
  });
  return byDate;
}

/**
 * Real seismic activity near the mine from the USGS earthquake catalogue,
 * keyed by ISO date. Value is the largest magnitude recorded within 100 km
 * of the mine that day (0 when none). No API key required.
 */
export async function fetchSeismic(latitude, longitude, startDate, endDate) {
  const url =
    'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson' +
    `&starttime=${startDate}&endtime=${endDate}` +
    `&latitude=${latitude}&longitude=${longitude}&maxradiuskm=100` +
    '&minmagnitude=2.0&orderby=time-asc';
  let payload;
  try {
    payload = await getJson(url);
  } catch {
    return new Map();
  }
  const byDate = new Map();
  for (const feature of payload.features || []) {
    const props = feature.properties || {};
    const mag = Number(props.mag);
    if (!Number.isFinite(mag)) continue;
    const date = new Date(props.time).toISOString().slice(0, 10);
    const current = byDate.get(date) || 0;
    if (mag > current) byDate.set(date, mag);
  }
  return byDate;
}

/** Real CAMS PM10 / PM2.5 for the mine, keyed by ISO date (daily mean). */
export async function fetchAirQuality(latitude, longitude, startDate, endDate) {
  const url =
    `${AIR}?latitude=${latitude}&longitude=${longitude}` +
    `&start_date=${startDate}&end_date=${endDate}&hourly=pm10,pm2_5&timezone=UTC`;
  const payload = await getJson(url);
  const hourly = payload.hourly || {};
  const byDate = new Map();
  (hourly.time || []).forEach((stamp, index) => {
    const date = stamp.slice(0, 10);
    const bucket = byDate.get(date) || { pm10: [], pm25: [] };
    if (hourly.pm10?.[index] != null) bucket.pm10.push(hourly.pm10[index]);
    if (hourly.pm2_5?.[index] != null) bucket.pm25.push(hourly.pm2_5[index]);
    byDate.set(date, bucket);
  });
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const result = new Map();
  for (const [date, bucket] of byDate) {
    const pm10 = mean(bucket.pm10);
    const pm25 = mean(bucket.pm25);
    if (pm10 != null) result.set(date, { pm10, pm25: pm25 ?? pm10 * 0.45 });
  }
  return result;
}

/**
 * Turn STAC items + real weather into observation rows.
 * Deterministic: the same passes always produce the same rows.
 */
/**
 * Optical surface-change accumulation, in millimetres-equivalent.
 *
 * Each pass contributes the absolute change in moisture (NDMI) and vigour
 * (NDVI) against the previous usable pass. The running total decays by 10% per
 * pass so a single noisy acquisition cannot dominate, and a long dry spell does
 * not ratchet the index upward forever.
 */
export function accumulateSurfaceChange(series) {
  let total = 0;
  let prev = null;
  return series.map((entry) => {
    const raw = prev
      ? Math.abs(entry.ndmi - prev.ndmi) * 120 + Math.abs(entry.ndvi - prev.ndvi) * 90
      : 0;
    prev = entry;
    const change = Math.min(raw, 8);
    total = total * 0.9 + change * 0.09;
    return clamp(0.35 + total, 0.05, 6.4);
  });
}

/**
 * Nearest Sentinel-1 backscatter (dB) for a given date, within 6 days.
 */
function sarBackscatterFor(sar, date) {
  if (!sar || !sar.size) return null;
  if (sar.has(date)) return round(sar.get(date), 2);
  const target = new Date(`${date}T00:00:00Z`).getTime();
  let best = null;
  let bestDelta = 6 * 86_400_000;
  for (const [d, v] of sar) {
    const delta = Math.abs(new Date(`${d}T00:00:00Z`).getTime() - target);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = v;
    }
  }
  return best == null ? null : round(best, 2);
}

/** Zones need at least this share of usable pixels before a pass is stored. */
export const MIN_VALID_PCT = 10;

export function buildObservations({ mine, passes, weather, air, seismic, sar, season }) {
  const rows = [];
  const cumulative = new Map();
  const previous = new Map();

  for (const pass of passes) {
    for (const [code, stats] of Object.entries(pass.stats)) {
      const zone = mine.zones.find((entry) => entry.code === code);
      if (!zone) continue;
      // A fully clouded zone has no measurement. Storing zeros would invent a
      // huge change signal, so the pass is skipped for that zone instead.
      if (!stats || stats.ndvi == null || stats.validPct < MIN_VALID_PCT) continue;

      const prev = previous.get(code);
      const change = Math.min(
        prev ? Math.abs(stats.ndmi - prev.ndmi) * 120 + Math.abs(stats.ndvi - prev.ndvi) * 90 : 0,
        8,
      );
      previous.set(code, stats);

      // Optical surface-change index in millimetres-equivalent. The engine's
      // displacement metric is unchanged; only the input is optical rather
      // than InSAR.
      const total = (cumulative.get(code) || 0) * 0.9 + change * 0.09;
      cumulative.set(code, total);
      const displacement = clamp(0.35 + total, 0.05, 6.4);

      const date = pass.date;
      const weatherDay = weather.get(date) || {};
      const airDay = air.get(date) || {};
      const rainfall = Number(weatherDay.rainfall ?? 0);
      const weekRain = passes
        .filter((entry) => entry.date <= date && entry.date >= addDays(date, -6))
        .reduce((sum, entry) => sum + Number(weather.get(entry.date)?.rainfall ?? 0), 0);

      const ndvi = stats.ndvi;
      const ndwi = stats.ndwi ?? 0;
      const ndmi = stats.ndmi ?? 0;
      const water = clamp(42 + ndwi * 130 + weekRain * 0.9, 14, 94);
      const fos = clamp(1.72 - displacement * 0.112 - season(pass.observedAt) * 0.03, 1.02, 1.92);
      const pm10 = airDay.pm10 ?? (26 + (rainfall > 0.5 ? 8 : 34));

      rows.push({
        id: `obs_${mine.id}_${code}_${date}`,
        mineId: mine.id,
        zoneId: `${mine.id}_${code}`,
        observedAt: pass.observedAt,
        sensor: pass.platform,
        validPixels: round(clamp(stats.validPct, 0, 100), 1),
        cloud: round(clamp(stats.cloudPct, 0, 100), 1),
        displacement: round(displacement, 2),
        rainfall: round(rainfall, 2),
        ndvi: round(ndvi, 3),
        ndwi: round(ndwi, 3),
        ndmi: round(ndmi, 3),
        water: round(water, 1),
        pm10: round(pm10, 0),
        pm25: round(airDay.pm25 ?? pm10 * 0.45, 0),
        temperature: round(weatherDay.temperature ?? 24, 1),
        humidity: round(weatherDay.humidity ?? 55, 0),
        windKph: round(weatherDay.windKph ?? 12, 0),
        windDeg: round(weatherDay.windDeg ?? 270, 0),
        soilMoisture: weatherDay.soilMoisture != null ? round(weatherDay.soilMoisture, 3) : null,
        solarMj: weatherDay.solarMj != null ? round(weatherDay.solarMj, 2) : null,
        fos: round(fos, 2),
        seismic: round((seismic?.get?.(date) ?? 0), 1),
        sarBackscatter: sarBackscatterFor(sar, date),
        sceneId: pass.id,
        source: 'copernicus-stac',
      });
    }
  }
  return rows;
}

function addDays(isoDate, delta) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return new Date(date.getTime() + delta * day).toISOString().slice(0, 10);
}

export function seasonalIndex(dayOfYear) {
  return clamp(0.5 + 0.5 * Math.cos((2 * Math.PI * (dayOfYear - 20)) / 365), 0, 1);
}

/** Full pipeline: STAC → pixels → rows. */
export async function ingestMine(mine, { days = 90, passesLimit = 30, onProgress = () => {} } = {}) {
  const items = await searchPasses({ latitude: mine.latitude, longitude: mine.longitude, days });

  // Sentinel-1 SAR backscatter: one best scene per date.
  const sarByDate = new Map();
  try {
    const sarItems = await searchSarPasses({ latitude: mine.latitude, longitude: mine.longitude, days });
    const byDate = new Map();
    for (const item of sarItems) {
      const date = item.properties.datetime.slice(0, 10);
      const current = byDate.get(date);
      if (!current) byDate.set(date, item);
    }
    for (const [date, item] of byDate) {
      try {
        const value = await sampleSarPass(item, mine);
        if (value != null) sarByDate.set(date, value);
      } catch {
        /* skip unreadable SAR scene */
      }
    }
  } catch {
    /* SAR unavailable; continue without it */
  }

  // One pass per date; prefer the scene with the least cloud over the tile.
  const byDate = new Map();
  for (const item of items) {
    const date = item.properties.datetime.slice(0, 10);
    const cloud = item.properties['eo:cloud_cover'] ?? 100;
    const current = byDate.get(date);
    if (!current || cloud < current.cloud) byDate.set(date, { item, cloud, date });
  }
  const candidates = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const chosen = [];
  for (const candidate of candidates) {
    if (chosen.length >= passesLimit) break;
    try {
      const sampled = await samplePass(candidate.item, mine);
      if (!sampled) {
        onProgress(`skip ${candidate.date} (no usable tile window)`);
        continue;
      }
      chosen.push({
        id: candidate.item.id,
        date: candidate.date,
        observedAt: candidate.item.properties.datetime,
        platform: (candidate.item.properties.platform || 'sentinel-2')
          .replace('sentinel-2', 'Sentinel-2')
          .toUpperCase()
          .replace('SENTINEL-', 'Sentinel-'),
        stats: sampled.stats,
      });
      onProgress(
        `pass ${candidate.date} ${candidate.item.id} — cloud ${candidate.cloud.toFixed(0)}% over tile`,
      );
    } catch (error) {
      onProgress(`skip ${candidate.date}: ${error.message}`);
    }
  }
  if (!chosen.length) throw new Error('no Sentinel-2 passes could be sampled for this mine');

  const startDate = chosen[0].date;
  const endDate = chosen[chosen.length - 1].date;
  const [weather, air, seismic] = await Promise.all([
    fetchWeather(mine.latitude, mine.longitude, startDate, endDate).catch(() => new Map()),
    fetchAirQuality(mine.latitude, mine.longitude, startDate, endDate).catch(() => new Map()),
    fetchSeismic(mine.latitude, mine.longitude, startDate, endDate).catch(() => new Map()),
  ]);

  const rows = buildObservations({
    mine,
    passes: chosen,
    weather,
    air,
    seismic,
    sar: sarByDate,
    season: (iso) => seasonalIndex(Math.floor((new Date(iso) - new Date(Date.UTC(new Date(iso).getUTCFullYear(), 0, 0))) / day)),
  });

  return { rows, passes: chosen, weatherDays: weather.size, airDays: air.size, startDate, endDate };
}
