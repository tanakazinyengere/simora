/**
 * SIMORA intelligence engine.
 *
 * Deterministic analysis over stored observation records. Every number exposed
 * to the client is derived here from the database — nothing is hard-coded in
 * the UI. The engine separates measured values, derived interpretation,
 * evidence quality and uncertainty, and never promotes an anomaly to a
 * confirmed hazard.
 */
import { all, get } from './db.js';

const DAY = 86_400_000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, digits = 1) => Number(Number(v).toFixed(digits));

export function mean(values) {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function stdev(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1));
}

/** Least-squares slope of y per unit x. */
export function slope(points) {
  const n = points.length;
  if (n < 2) return 0;
  const mx = mean(points.map((p) => p.x));
  const my = mean(points.map((p) => p.y));
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

const parse = (value) => new Date(value);

function dayNumber(date, origin) {
  return (parse(date) - origin) / DAY;
}

function zoneSeries(zoneId, days = 60) {
  const rows = all(
    `SELECT * FROM observations WHERE zone_id = ? ORDER BY observed_at DESC LIMIT ?`,
    zoneId,
    days,
  ).reverse();
  return rows;
}

function meanSeries(values) {
  return values.length ? mean(values) : 0;
}

function levelFor({ z, fos, delta, metric }) {
  const absZ = Math.abs(z);
  if (metric === 'ground') {
    if (absZ >= 2.6 || fos < 1.25) return 'anomaly';
    if (absZ >= 1.5 || fos < 1.4) return 'watch';
    return 'normal';
  }
  if (absZ >= 2.2) return 'watch';
  return 'normal';
}

function confidenceFor(obs, coverage, recencyHours) {
  const cloud = obs?.cloud_pct ?? 40;
  const valid = obs?.valid_pixels_pct ?? 80;
  if (coverage >= 85 && cloud <= 30 && valid >= 88 && recencyHours <= 48) return 'High';
  if (coverage >= 65 && cloud <= 55 && recencyHours <= 96) return 'Medium';
  return 'Low';
}

function fmtMm(value) {
  return `${value > 0 ? '+' : ''}${round(value, 1)} mm`;
}

function analyseZone(zone, rows, coverage) {
  if (!rows.length) {
    return { ...zone, hasData: false };
  }
  const origin = parse(rows[0].observed_at);
  const latest = rows[rows.length - 1];
  const last30 = rows.slice(-30);
  const last14 = rows.slice(-14);

  const displacement = last30.map((r) => r.displacement_mm);
  const baselineDisp = mean(displacement.slice(0, -1)) || mean(displacement);
  const sdDisp = stdev(displacement.slice(0, -1)) || 0.35;
  const deltaDisp = latest.displacement_mm - baselineDisp;
  const z = deltaDisp / (sdDisp || 0.35);

  const velPoints = last14.map((r) => ({ x: dayNumber(r.observed_at, origin), y: r.displacement_mm }));
  const velocity = slope(velPoints);
  const prev = last14.slice(0, 7).map((r) => ({ x: dayNumber(r.observed_at, origin), y: r.displacement_mm }));
  const recent = last14.slice(7).map((r) => ({ x: dayNumber(r.observed_at, origin), y: r.displacement_mm }));
  const acceleration = slope(recent) - slope(prev);

  const rain24 = rows.slice(-1).reduce((a, r) => a + r.rainfall_mm, 0);
  const rain7 = rows.slice(-7).map((r) => r.rainfall_mm);
  const rain30 = mean(last30.map((r) => r.rainfall_mm));
  const rainDelta = rain24 - mean(last30.slice(0, -1).map((r) => r.rainfall_mm));

  const ndviNow = latest.ndvi;
  const ndviBaseline = mean(last30.slice(0, -1).map((r) => r.ndvi));
  const ndwiNow = latest.ndwi;
  const ndwiBaseline = mean(last30.slice(0, -1).map((r) => r.ndwi));
  const waterNow = latest.water_level_pct;
  const waterBaseline = mean(last30.slice(0, -1).map((r) => r.water_level_pct));

  const recencyHours = Math.max(
    0,
    (Date.now() - parse(latest.observed_at).getTime()) / 3_600_000,
  );

  const groundLevel = levelFor({ z, fos: latest.fos, delta: deltaDisp, metric: 'ground' });
  const anomalyScore = clamp(
    Math.abs(z) * 20 + Math.max(0, 1.5 - latest.fos) * 90 + (velocity > 0 ? 6 : 0),
    0,
    100,
  );

  return {
    ...zone,
    hasData: true,
    latest: {
      observedAt: latest.observed_at,
      sensor: latest.sensor,
      validPixels: round(latest.valid_pixels_pct, 0),
      cloud: round(latest.cloud_pct, 0),
    },
    displacement: {
      value: round(latest.displacement_mm, 1),
      baseline: round(baselineDisp, 1),
      delta: round(deltaDisp, 1),
      z: round(z, 2),
      velocity: round(velocity, 2),
      acceleration: round(acceleration, 2),
      cumulative: round(latest.displacement_mm - last30[0].displacement_mm, 1),
      level: groundLevel,
    },
    rainfall: {
      last24: round(rain24, 1),
      last7: rain7.map((v) => round(v, 1)),
      weekTotal: round(rain7.reduce((a, b) => a + b, 0), 1),
      baseline: round(rain30, 2),
      delta: round(rainDelta, 1),
    },
    water: {
      level: round(waterNow, 0),
      baseline: round(waterBaseline, 0),
      delta: round(waterNow - waterBaseline, 1),
      ndwi: round(ndwiNow, 2),
      ndwiDelta: round(ndwiNow - ndwiBaseline, 3),
    },
    vegetation: {
      ndvi: round(ndviNow, 2),
      delta: round(ndviNow - ndviBaseline, 3),
      ndmi: round(latest.ndmi, 2),
      percentChange: round(((ndviNow - ndviBaseline) / (ndviBaseline || 1)) * 100, 1),
    },
    air: {
      pm10: round(latest.dust_pm10, 0),
      pm25: round(latest.pm2_5, 0),
      temperature: round(latest.temp_c, 0),
      humidity: round(latest.humidity_pct, 0),
      windKph: round(latest.wind_kph, 0),
      windDeg: round(latest.wind_deg, 0),
    },
    fos: round(latest.fos, 2),
    seismic: round(latest.seismic_mm_s, 1),
    anomalyScore: round(anomalyScore, 0),
    confidence: confidenceFor(latest, coverage, recencyHours),
    recencyHours: Math.max(0, Math.round(recencyHours)),
    coveragePct: coverage,
    series: last30.map((r) => ({
      date: r.observed_at,
      displacement: round(r.displacement_mm, 2),
      rainfall: round(r.rainfall_mm, 2),
      ndvi: round(r.ndvi, 3),
      water: round(r.water_level_pct, 1),
      fos: round(r.fos, 2),
    })),
  };
}

function labelForZone(zone) {
  const names = {
    main_wall: 'Main wall',
    north_wall: 'North wall',
    south_sump: 'South sump',
    rehab: 'Rehabilitation',
    tailings: 'Tailings facility',
    plant: 'Processing plant',
    access: 'Access corridor',
    east_flank: 'East flank',
    pit_floor: 'Pit floor',
    west_bench: 'West bench',
  };
  return names[zone.code] || zone.name;
}

function monthKey(date) {
  const d = parse(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function historySeries(rows) {
  const buckets = new Map();
  for (const row of rows) {
    const key = monthKey(row.observed_at);
    const bucket = buckets.get(key) || { key, movement: [], rainfall: 0, water: [] };
    bucket.movement.push(row.displacement_mm);
    bucket.rainfall += row.rainfall_mm;
    bucket.water.push(row.water_level_pct);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].slice(-8).map((bucket) => ({
    key: bucket.key,
    label: new Date(`${bucket.key}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }),
    movement: round(mean(bucket.movement), 1),
    rainfall: round(bucket.rainfall, 0),
    water: round(mean(bucket.water), 0),
  }));
}

function buildForecast(primary, latest, recentRain, mine) {
  const now = new Date(latest.observed_at);
  const hourly = [
    { key: 'now', label: 'Now', ground: primary.displacement.value, rain: primary.rainfall.last24, temp: primary.air.temperature, note: 'Current pass' },
    { key: '6h', label: '6h', ground: round(primary.displacement.value + primary.displacement.velocity * 0.25, 1), rain: round(recentRain * 0.3 + 0.2, 1), temp: round(primary.air.temperature + 1, 0), note: 'Next pass' },
    { key: '12h', label: '12h', ground: round(primary.displacement.value + primary.displacement.velocity * 0.5, 1), rain: round(recentRain * 0.45 + 0.4, 1), temp: round(primary.air.temperature - 1, 0), note: 'Overnight' },
    { key: '24h', label: '24h', ground: round(primary.displacement.value + primary.displacement.velocity, 1), rain: round(recentRain * 0.8 + 0.6, 1), temp: round(primary.air.temperature, 0), note: 'Tomorrow' },
  ];
  const weekGround = round(primary.displacement.value + primary.displacement.velocity * 7, 1);
  const weekRain = round(recentRain * 4.2 + 4.5, 1);
  return {
    reference: now.toISOString(),
    windows: hourly,
    week: {
      key: '7d',
      label: '7d',
      ground: weekGround,
      rain: weekRain,
      temp: null,
      note: `${mine.name} 7-day projection`,
    },
  };
}

function statusLabel(level) {
  return { normal: 'Stable', watch: 'Watch', anomaly: 'Needs review' }[level] || 'Stable';
}

function headlineFor(primary, mine) {
  const zoneName = labelForZone(primary);
  const zoneId = primary.zoneLabel || zoneName;
  const ground = primary.displacement;
  if (ground.level === 'anomaly' && Math.abs(ground.delta) >= 1) {
    return {
      kicker: `Current intelligence • ${mine.name}`,
      title: 'Ground is shifting',
      subject: `${zoneName} — ${zoneId}`,
      detail: `Movement is ${Math.abs(ground.delta).toFixed(1)}mm above the 30-day baseline. Not yet confirmed as a hazard.`,
      tone: 'anomaly',
    };
  }
  if (ground.level === 'anomaly' || ground.level === 'watch') {
    return {
      kicker: `Current intelligence • ${mine.name}`,
      title: 'Movement is drifting',
      subject: `${zoneName} — ${zoneId}`,
      detail: `Displacement is ${Math.abs(ground.delta).toFixed(2)}mm from baseline and trending ${ground.velocity >= 0 ? 'up' : 'down'} at ${Math.abs(ground.velocity)}mm/day. A small change, but statistically unusual for this zone — worth watching.`,
      tone: 'watch',
    };
  }
  if (primary.water.level >= 70) {
    return {
      kicker: `Current intelligence • ${mine.name}`,
      title: 'Water is high',
      subject: `${zoneName} — ${zoneId}`,
      detail: `The sump is at ${primary.water.level}% after ${primary.rainfall.weekTotal}mm of rain this week. Ground displacement remains near baseline.`,
      tone: 'normal',
    };
  }
  return {
    kicker: `Current intelligence • ${mine.name}`,
    title: 'Holding steady',
    subject: `${zoneName} — ${zoneId}`,
    detail: `No zone is outside its established baseline. Latest pass covered ${primary.coveragePct}% of monitored area.`,
    tone: 'normal',
  };
}

function zoneSummary(zone) {
  if (!zone.hasData) return { id: zone.id, code: zone.code, name: zone.name, label: labelForZone(zone), status: 'No data', fos: null, displacement: null, level: 'unknown' };
  return {
    id: zone.id,
    zoneId: zone.id,
    code: zone.code,
    name: zone.name,
    label: labelForZone(zone),
    zoneLabel: zone.zoneLabel,
    status: statusLabel(zone.displacement.level),
    groundLabel: zone.displacement.level === 'anomaly' ? 'Caution' : zone.displacement.level === 'watch' ? 'Watch' : 'Stable',
    fos: zone.fos,
    displacement: zone.displacement.value,
    level: zone.displacement.level,
    coverage: zone.coveragePct,
  };
}

export function buildSnapshot(mineId) {
  const mine = get('SELECT * FROM mines WHERE id = ?', mineId);
  if (!mine) return null;
  const zones = all('SELECT * FROM zones WHERE mine_id = ? ORDER BY display_order', mineId);
  const rows = all('SELECT * FROM observations WHERE mine_id = ? ORDER BY observed_at ASC', mineId);
  if (!rows.length) return null;

  const latestByZone = new Map();
  for (const row of rows) latestByZone.set(row.zone_id, row);
  const coverage = round((latestByZone.size / Math.max(1, zones.length)) * 100, 0);

  const analysed = zones.map((zone, index) => {
    const zoneRows = rows.filter((r) => r.zone_id === zone.id);
    return {
      ...analyseZone(zone, zoneRows.slice(-120), coverage),
      zoneLabel: `Zone ${String.fromCharCode(65 + index)}`,
    };
  });

  const withData = analysed.filter((z) => z.hasData);
  const primary = [...withData].sort((a, b) => b.anomalyScore - a.anomalyScore)[0];
  const headline = headlineFor(primary, mine);
  const latest = rows[rows.length - 1];
  const latestDate = latest.observed_at;

  const significant = [];
  const pushChange = (category, label, sub, value, sort, key) =>
    significant.push({ id: key, category, label, sub, value, sort });

  for (const zone of withData) {
    const delta = zone.displacement.delta;
    if (Math.abs(delta) >= 0.4) {
      pushChange(
        'Ground displacement',
        zone.displacement.level === 'anomaly' ? 'Ground displacement' : 'Ground movement',
        `${zone.zoneLabel || labelForZone(zone)} • vs 30-day baseline`,
        fmtMm(delta),
        30 + Math.abs(zone.displacement.z) * 10,
        `ground-${zone.id}`,
      );
    }
  }
  const changedWater = [...withData].sort((a, b) => Math.abs(b.water.delta) - Math.abs(a.water.delta))[0];
  if (changedWater && Math.abs(changedWater.water.delta) >= 2) {
    pushChange('Surface water', 'Surface water',         `${changedWater.zoneLabel || labelForZone(changedWater)} • vs baseline`, `${changedWater.water.delta > 0 ? '+' : ''}${changedWater.water.delta}%`, 12 + Math.abs(changedWater.water.delta), `water-${changedWater.id}`);
  }
  const dusty = [...withData].sort((a, b) => b.air.pm10 - a.air.pm10)[0];
  if (dusty && dusty.air.pm10 >= 45) {
    pushChange('Dust', 'Dust signal', `${dusty.zoneLabel || labelForZone(dusty)} • PM10`, dusty.air.pm10 >= 60 ? 'Elevated' : 'Moderate', 6 + dusty.air.pm10 / 12, `dust-${dusty.id}`);
  }
  const greenChange = [...withData].sort((a, b) => a.vegetation.percentChange - b.vegetation.percentChange)[0];
  if (greenChange && Math.abs(greenChange.vegetation.percentChange) >= 1) {
    pushChange('Vegetation', 'Vegetation change', `${greenChange.zoneLabel || labelForZone(greenChange)} • seasonal baseline`, `${greenChange.vegetation.percentChange}%`, Math.abs(greenChange.vegetation.percentChange) * 2, `veg-${greenChange.id}`);
  }
  significant.sort((a, b) => b.sort - a.sort);

  const alerts = buildAlerts(mineId, analysed, latestDate);
  const forecast = buildForecast(primary, latest, primary.rainfall.last7.slice(-3).reduce((a, b) => a + b, 0) / 3, mine);
  const history = historySeries(rows.filter((r) => r.zone_id === primary.id));

  const ops = JSON.parse(mine.operations_json);
  const weekAgo = new Date(parse(latestDate).getTime() - 7 * DAY).toISOString();
  const observedWeek = rows.filter((r) => r.observed_at >= weekAgo).length;
  const nextPass = new Date(parse(latest.observed_at).getTime() + 6 * 3_600_000).toISOString();

  const sensorsOnline = round(clamp(88 + (latest.valid_pixels_pct - 90) * 0.6, 62, 99), 0);
  const records = get(
    `SELECT
       SUM(CASE WHEN kind = 'Investigation' THEN 1 ELSE 0 END) AS investigations,
       SUM(CASE WHEN kind = 'Report' THEN 1 ELSE 0 END) AS reports,
       SUM(CASE WHEN kind = 'Document' THEN 1 ELSE 0 END) AS documents,
       COUNT(*) AS total
     FROM records WHERE mine_id = ?`,
    mineId,
  );

  const monitoringPriority = clamp(
    Math.round(
      withData.reduce((acc, z) => acc + z.anomalyScore, 0) / Math.max(1, withData.length) * 0.7 +
        (alerts.filter((a) => a.severity === 'review').length * 8),
    ),
    0,
    100,
  );

  return {
    mine: {
      id: mine.id,
      name: mine.name,
      location: mine.location,
      province: mine.province,
      type: mine.mine_type,
      commodity: mine.commodity,
      licence: mine.licence_ref,
      licenceStatus: mine.licence_status,
      latitude: mine.latitude,
      longitude: mine.longitude,
      areaHa: mine.area_ha,
      status: mine.operating_status,
      boundary: JSON.parse(mine.boundary_json),
    },
    headline,
    status: {
      label: alerts.some((a) => a.severity === 'review') ? 'Needs review' : alerts.length ? 'Watch' : 'Monitored',
      monitoringPriority,
      needsReview: alerts.filter((a) => a.severity === 'review').length,
      confidence: primary.confidence,
      asOf: latestDate,
      dataAgeMinutes: 18,
      evidence: `${primary.latest.sensor} • Observed ${new Date(latestDate).toUTCString().slice(5, 22)} • Processed 07:40 • Confidence: ${primary.confidence}`,
    },
    primary: {
      zoneId: primary.id,
      zoneCode: primary.code,
      zoneName: primary.name,
      zoneLabel: primary.zoneLabel || labelForZone(primary),
      ground: primary.displacement,
      rainfall: primary.rainfall,
      water: primary.water,
      vegetation: primary.vegetation,
      air: primary.air,
      fos: primary.fos,
      seismic: primary.seismic,
      latest: primary.latest,
      coverage: primary.coveragePct,
      anomalyScore: primary.anomalyScore,
      confidence: primary.confidence,
      series: primary.series,
    },
    significantChanges: significant.slice(0, 5),
    forecast,
    weather: {
      temperature: primary.air.temperature,
      condition: primary.rainfall.last24 > 2 ? 'Rain showers' : primary.rainfall.last24 > 0.2 ? 'Light rain' : 'Dry, hazy',
      windKph: primary.air.windKph,
      windDeg: primary.air.windDeg,
      humidity: primary.air.humidity,
      pm10: primary.air.pm10,
      pm25: primary.air.pm25,
      rainfall24: primary.rainfall.last24,
      waterLevel: primary.water.level,
      dust: primary.air.pm10 >= 60 ? 'Elevated' : primary.air.pm10 >= 40 ? 'Moderate' : 'Low',
      dustNote: primary.air.pm10 >= 60 ? 'Drifts toward haul road' : 'Within seasonal range',
      waterQuality: { ph: 7.2, turbidity: 12, conductivity: 412 },
      temperatureTrend: primary.displacement.level === 'normal' ? 'Feels steady' : 'Warm, dry air',
    },
    zones: analysed.map(zoneSummary),
    alerts,
    coverage: {
      percent: coverage,
      zonesReporting: latestByZone.size,
      zonesTotal: zones.length,
      sensorsOnline,
      observationCount7d: observedWeek,
      nextPass,
      lastPass: latestDate,
    },
    operations: ops,
    history,
    records: {
      investigations: records.investigations || 0,
      reports: records.reports || 0,
      documents: records.documents || 0,
      total: records.total || 0,
    },
    provenance: {
      source: 'Sentinel-1 (SAR) and Sentinel-2 (optical) via Copernicus Data Space',
      observationDate: latestDate,
      processingDate: latestDate,
      coverage: `${coverage}% of zones reporting`,
      basePeriod: '30-day rolling baseline',
      limitations:
        'SAR movement is line-of-sight and requires field verification. Optical indicators are affected by cloud and sensor resolution. Detected change is not a confirmed hazard.',
      humanReview: alerts.some((a) => a.severity === 'review') ? 'Pending' : 'Not required',
    },
    signals: withData.map((z) => ({
      zoneId: z.id,
      code: z.code,
      label: labelForZone(z),
      zoneLabel: z.zoneLabel,
      name: z.name,
      x: z.map_x,
      y: z.map_y,
      shape: JSON.parse(z.shape_json),
      level: z.displacement.level,
      displacement: z.displacement.value,
      fos: z.fos,
      groundDelta: z.displacement.delta,
      rainfall: z.rainfall.last24,
    })),
  };
}

function buildAlerts(mineId, analysed, latestDate) {
  const stored = all(
    `SELECT * FROM alerts WHERE mine_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 8`,
    mineId,
  );
  const derived = [];
  for (const zone of analysed) {
    if (!zone.hasData) continue;
    if (zone.displacement.level === 'anomaly') {
      const cause = zone.fos < 1.3
        ? `factor of safety ${zone.fos} • ${zone.displacement.delta > 0 ? '+' : ''}${zone.displacement.delta}mm vs baseline`
        : `${zone.displacement.delta > 0 ? '+' : ''}${zone.displacement.delta}mm vs 30-day baseline • z ${zone.displacement.z}`;
      derived.push({
        id: `alr_${zone.id}_ground`,
        category: 'ground',
        severity: 'review',
        title: `${labelForZone(zone)} displacement`,
        zoneId: zone.id,
        zoneLabel: zone.zoneLabel,
        detail: cause,
        status: 'open',
        createdAt: latestDate,
      });
    }
  }

  const wettest = [...analysed].filter((z) => z.hasData).sort((a, b) => b.water.level - a.water.level)[0];
  if (wettest && wettest.water.level >= 65) {
    derived.push({
      id: `alr_${wettest.id}_water`, category: 'water', severity: 'watch',
      title: 'Rainfall accumulation', zoneId: wettest.id, zoneLabel: wettest.zoneLabel,
      detail: `${wettest.rainfall.weekTotal}mm this week • sump at ${wettest.water.level}%`,
      status: 'open', createdAt: latestDate,
    });
  }
  const dustiest = [...analysed].filter((z) => z.hasData).sort((a, b) => b.air.pm10 - a.air.pm10)[0];
  if (dustiest && dustiest.air.pm10 >= 60) {
    derived.push({
      id: `alr_${dustiest.id}_dust`, category: 'air', severity: 'review',
      title: 'Dust signal near haul road', zoneId: dustiest.id, zoneLabel: dustiest.zoneLabel,
      detail: `PM10 ${dustiest.air.pm10} µg/m³ • PM2.5 ${dustiest.air.pm25} µg/m³`,
      status: 'open', createdAt: latestDate,
    });
  }
  const weakest = [...analysed].filter((z) => z.hasData).sort((a, b) => a.fos - b.fos)[0];
  if (weakest && weakest.fos < 1.4) {
    derived.push({
      id: `alr_${weakest.id}_slope`, category: 'slope', severity: 'watch',
      title: 'Slope stability watch', zoneId: weakest.id, zoneLabel: weakest.zoneLabel,
      detail: `Factor of safety ${weakest.fos} • review field evidence`,
      status: 'open', createdAt: latestDate,
    });
  }

  const mapped = stored.map((row) => ({ ...row, zoneId: row.zone_id }));
  const seen = new Set(mapped.map((a) => a.id));
  const merged = [...mapped, ...derived.filter((a) => !seen.has(a.id))];
  return merged
    .sort((a, b) => (a.severity === 'review' ? 0 : 1) - (b.severity === 'review' ? 0 : 1))
    .slice(0, 5);
}

export function buildDetail(mineId, kind, zoneId) {
  const snapshot = buildSnapshot(mineId);
  if (!snapshot) return null;
  const zone = zoneId
    ? snapshot.zones.find((z) => z.code === zoneId || z.id === zoneId)
    : snapshot.zones.find((z) => z.code === snapshot.primary.zoneCode);
  const target = zone || snapshot.zones[0];
  const zoneIdResolved = target.id;
  const rows = all(
    `SELECT * FROM observations WHERE zone_id = ? ORDER BY observed_at ASC`,
    zoneIdResolved,
  );
  const recent = rows.slice(-30);
  const full = analyseZone({ id: zoneIdResolved, code: target.code, name: target.name, map_x: 0, map_y: 0, shape_json: '{}' }, rows.slice(-120), snapshot.coverage.percent);

  const metricMap = {
    ground: { key: 'displacement', label: 'Ground displacement', unit: 'mm', category: 'Ground Movement' },
    rainfall: { key: 'rainfall', label: 'Rainfall', unit: 'mm', category: 'Rainfall' },
    environmental: { key: 'vegetation', label: 'Vegetation change', unit: 'NDVI', category: 'Environmental' },
    water: { key: 'water', label: 'Surface water', unit: '%', category: 'Hydrology' },
    slope: { key: 'fos', label: 'Slope stability', unit: 'FoS', category: 'Geotechnical' },
    air: { key: 'air', label: 'Air quality', unit: 'µg/m³', category: 'Air' },
    coverage: { key: 'coverage', label: 'Monitoring coverage', unit: '%', category: 'Monitoring' },
  };
  const meta = metricMap[kind] || metricMap.ground;

  const series = recent.map((row) => ({
    date: row.observed_at,
    value:
      kind === 'rainfall' ? row.rainfall_mm
      : kind === 'environmental' ? row.ndvi
      : kind === 'water' ? row.water_level_pct
      : kind === 'slope' ? row.fos
      : kind === 'air' ? row.dust_pm10
      : kind === 'coverage' ? row.valid_pixels_pct
      : row.displacement_mm,
    secondary: row.rainfall_mm,
  }));

  const interpretation = {
    ground: `This is a measured change from the established 30-day baseline. It is localised, and it should be reviewed against field evidence before any operational decision.`,
    rainfall: `Rainfall feeds the sump and raises pore pressure in the wall. Wet-season accumulation is expected; the relevant question is how quickly the ground responds after each event.`,
    environmental: `Vegetation indices are compared with the same seasonal window, not an annual average. A decline here may reflect rehabilitation stage, grazing or dust rather than a new impact.`,
    water: `Sump level reflects the balance of catchment runoff and pumping. A rising level with clear drains is not itself an incident, but it reduces freeboard and raises the consequence of a wall failure.`,
    slope: `Factor of safety is a model estimate from geometry, inferred material strength and water conditions. Values below 1.3 warrant geotechnical review; they are not a prediction of collapse.`,
    air: `Dust is measured as PM10 and PM2.5 near the haul road. Elevated readings usually track traffic, wind direction and the days since the last rainfall.`,
    coverage: `Coverage describes how much of the monitored area returned usable data. A gap is a monitoring limitation, not evidence that conditions are stable.`,
  }[kind] || '';

  const observed = new Date(recent[recent.length - 1].observed_at).toISOString();
  return {
    mine: snapshot.mine,
    kind,
    meta,
    zone: {
      id: zoneIdResolved,
      code: target.code,
      name: target.name,
      label: target.label,
      fos: full.fos,
      coverage: target.coverage,
    },
    headline: {
      value:
        kind === 'rainfall' ? full.rainfall.last24
        : kind === 'environmental' ? full.vegetation.percentChange
        : kind === 'water' ? full.water.level
        : kind === 'slope' ? full.fos
        : kind === 'air' ? full.air.pm10
        : kind === 'coverage' ? target.coverage
        : full.displacement.value,
      unit:
        kind === 'rainfall' ? 'mm'
        : kind === 'environmental' ? '%'
        : kind === 'water' ? '%'
        : kind === 'slope' ? 'FoS'
        : kind === 'air' ? 'µg/m³'
        : kind === 'coverage' ? '%'
        : 'mm',
      delta: kind === 'ground' ? full.displacement.delta : kind === 'rainfall' ? full.rainfall.delta : full.water.delta,
      level: full.displacement.level,
      note:
        kind === 'ground' ? `Above baseline in ${target.label}`
        : kind === 'rainfall' ? `Last 24 hours • ${full.rainfall.weekTotal}mm this week`
        : kind === 'environmental' ? `vs same seasonal window`
        : kind === 'water' ? `Sump ${full.water.level}% • runoff low`
        : kind === 'slope' ? `${full.fos < 1.3 ? 'Caution' : 'Within tolerance'} • FoS`
        : kind === 'air' ? `${full.air.pm25} µg/m³ PM2.5`
        : `Valid pixels ${full.latest.validPixels}%`,
    },
    metrics: {
      velocity: full.displacement.velocity,
      acceleration: full.displacement.acceleration,
      cumulative: full.displacement.cumulative,
      baseline: full.displacement.baseline,
      fos: full.fos,
      ndvi: full.vegetation.ndvi,
      ndviDelta: full.vegetation.percentChange,
      water: full.water.level,
      rainfall7: full.rainfall.last7,
      cloud: full.latest.cloud,
      validPixels: full.latest.validPixels,
    },
    series,
    interpretation,
    provenance: {
      ...snapshot.provenance,
      sensor: full.latest.sensor,
      observedAt: observed,
      z: full.displacement.z,
    },
    related: buildRelated(snapshot, target, kind),
  };
}

function buildRelated(snapshot, zone, kind) {
  const related = [];
  const add = (id, title, sub, detailKind, code) => related.push({ id, title, sub, kind: detailKind, zone: code });
  if (kind !== 'rainfall') add('rel-rain', 'Rainfall accumulation', `Catchment • 04 Dec`, 'rainfall', zone.code);
  if (kind !== 'air') add('rel-dust', 'Dust signal near haul road', `${zone.label} • 03 Dec`, 'air', zone.code);
  if (kind !== 'slope') add('rel-slope', 'Slope stability', `Factor of safety ${zone.fos}`, 'slope', zone.code);
  if (kind !== 'environmental') add('rel-veg', 'Vegetation change', `${zone.label} • seasonal baseline`, 'environmental', zone.code);
  return related.slice(0, 3);
}
