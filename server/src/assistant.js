/**
 * Ask SIMORA.
 *
 * Answers are composed from the same computed snapshot the interface renders,
 * so the assistant cannot claim facts the platform does not hold. Every reply
 * separates the measured value, the reading of it, and the limits of the
 * evidence.
 */
const round = (v, d = 1) => Number(Number(v).toFixed(d));

const TOPICS = [
  { key: 'ground', words: ['move', 'movement', 'ground', 'displac', 'shift', 'subsid', 'settle', 'mm'] },
  { key: 'slope', words: ['slope', 'fos', 'stabil', 'wall', 'collapse', 'geotech'] },
  { key: 'rainfall', words: ['rain', 'wet', 'storm', 'weather'] },
  { key: 'water', words: ['water', 'sump', 'flood', 'runoff', 'level', 'drain'] },
  { key: 'air', words: ['dust', 'air', 'pm10', 'pm2', 'wind', 'quality'] },
  { key: 'environmental', words: ['veget', 'ndvi', 'ndwi', 'rehab', 'environment', 'green'] },
  { key: 'coverage', words: ['coverage', 'gap', 'missing', 'sensor', 'fresh', 'cloud', 'data'] },
  { key: 'records', words: ['investigat', 'report', 'record', 'document'] },
];

function topicOf(text) {
  const lower = text.toLowerCase();
  let best = null;
  let score = 0;
  for (const topic of TOPICS) {
    const hits = topic.words.filter((w) => lower.includes(w)).length;
    if (hits > score) {
      best = topic.key;
      score = hits;
    }
  }
  return best || 'summary';
}

function evidenceFrom(snapshot, topic) {
  const p = snapshot.primary;
  const items = [
    { label: 'Source', value: p.latest.sensor + ' • Copernicus' },
    { label: 'Observed', value: new Date(p.latest.observedAt).toUTCString().slice(5, 22) },
    { label: 'Zone', value: `${p.zoneLabel} — ${p.zoneName}` },
    { label: 'Confidence', value: p.confidence },
    { label: 'Baseline', value: snapshot.provenance.basePeriod },
  ];
  if (topic === 'coverage') {
    items.push({ label: 'Coverage', value: `${snapshot.coverage.percent}% of zones` });
  }
  return items;
}

function groundAnswer(snapshot) {
  const p = snapshot.primary;
  const g = p.ground;
  const rising = g.velocity > 0;
  return {
    text:
      `${p.zoneLabel} is at ${g.value}mm displacement, ${Math.abs(g.delta)}mm ${g.delta >= 0 ? 'above' : 'below'} its ${snapshot.provenance.basePeriod} of ${g.baseline}mm. ` +
      `The trend is ${rising ? 'rising' : 'falling'} at about ${Math.abs(g.velocity)}mm/day and ${g.acceleration >= 0 ? 'accelerating' : 'easing'} by ${Math.abs(g.acceleration)}mm/day². ` +
      `This is classified as ${g.level === 'anomaly' ? 'an anomaly that needs review' : g.level === 'watch' ? 'a watch item' : 'within normal range'}.`,
    reading:
      g.level === 'anomaly'
        ? 'A measured change of this size deserves field verification at the wall before any operational decision. It is not a confirmed hazard.'
        : `The signal remains inside the range this zone has shown over its ${snapshot.provenance.basePeriod}. Continued monitoring is appropriate.`,
    limits:
      'SAR movement is line-of-sight and cannot describe subsurface conditions. Cloud and acquisition geometry reduce confidence.',
    followUps: ['Why is it moving?', 'How does this compare with last month?', 'What should I check in the field?'],
  };
}

function slopeAnswer(snapshot) {
  const p = snapshot.primary;
  return {
    text: `The modelled factor of safety in ${p.zoneLabel} is ${p.fos} (${p.fos < 1.3 ? 'caution' : 'within tolerance'}), with ${p.ground.value}mm of recorded displacement and ${p.ground.velocity}mm/day velocity.`,
    reading:
      p.fos < 1.3
        ? 'Values below 1.3 are a recognised review threshold in the geotechnical plan, not a prediction of failure. Review water conditions at the toe and the last survey.'
        : 'This sits above the review threshold. The relevant question is trend, not the single value.',
    limits:
      'FoS is a model estimate from inferred strength and geometry. It is not an instrument reading and should be checked against survey and piezometer data.',
    followUps: ['What is driving the factor of safety?', 'When was the last survey?', 'Open the movement detail'],
  };
}

function rainfallAnswer(snapshot) {
  const p = snapshot.primary;
  const w = snapshot.weather;
  return {
    text: `${p.rainfall.last24}mm fell in the last 24 hours and ${p.rainfall.weekTotal}mm over the past week. The sump in ${p.zoneLabel} is at ${p.water.level}%, ${Math.abs(p.water.delta)} points from baseline.`,
    reading:
      p.water.level >= 70
        ? 'The sump is carrying a high level. Freeboard and pump availability are the constraints to confirm before the next event.'
        : 'Runoff is being absorbed by current drainage and pumping capacity. No immediate capacity concern is visible in the data.',
    limits:
      'Rainfall is modelled from the nearest available gridded product and is not a gauge reading at the pit. Local intensity can exceed the modelled value.',
    followUps: ['Is the sump rising?', 'How much rain is forecast?', 'Show rainfall history'],
  };
}

function airAnswer(snapshot) {
  const p = snapshot.primary;
  const w = snapshot.weather;
  return {
    text: `PM10 is ${w.pm10}µg/m³ and PM2.5 is ${w.pm25}µg/m³ near the haul road, with wind ${w.windKph}km/h from ${w.windDeg}°. Dust is ${w.dust.toLowerCase()}.`,
    reading:
      w.pm10 >= 60
        ? 'Elevated dust usually tracks traffic intensity, dry days and wind direction. Suppression on the haul road is the direct control.'
        : 'Levels are within the range expected for this season and wind.',
    limits:
      'This is a satellite-derived and modelled dust signal, not a calibrated ground monitor. It indicates conditions, not personal exposure.',
    followUps: ['Where is the dust going?', 'When did dust last fall?', 'Show air detail'],
  };
}

function environmentalAnswer(snapshot) {
  const p = snapshot.primary;
  return {
    text: `NDVI is ${p.vegetation.ndvi} in ${p.zoneLabel}, ${p.vegetation.percentChange}% against the same seasonal window. NDMI is ${p.vegetation.ndmi}.`,
    reading:
      p.vegetation.percentChange < -1
        ? 'A decline in vegetation vigour is visible. In a rehabilitation area this may reflect stage of growth, grazing or dust rather than a new impact.'
        : 'Vegetation vigour is stable against the seasonal baseline.',
    limits:
      'Optical indices are affected by cloud, sensor angle, soil background and season. They do not identify the cause of change on their own.',
    followUps: ['Is this seasonal?', 'Show vegetation history', 'Open environmental detail'],
  };
}

function coverageAnswer(snapshot) {
  const c = snapshot.coverage;
  return {
    text: `${c.percent}% of zones reported on the last pass (${c.zonesReporting} of ${c.zonesTotal}). ${c.sensorsOnline}% of sensors are online and ${c.observationCount7d} observations were recorded in the last 7 days.`,
    reading:
      c.percent < 90
        ? 'A missing zone is a monitoring limitation: it means less is known, not that the area is stable.'
        : 'Coverage is sufficient to compare every zone against its baseline.',
    limits: 'Coverage counts usable pixels after cloud masking; partial coverage still reduces confidence.',
    followUps: ['Which zone is missing?', 'When is the next pass?', 'Show coverage detail'],
  };
}

function recordsAnswer(snapshot) {
  const r = snapshot.records;
  return {
    text: `This mine has ${r.investigations} investigation${r.investigations === 1 ? '' : 's'}, ${r.reports} report${r.reports === 1 ? '' : 's'} and ${r.documents} document${r.documents === 1 ? '' : 's'}.`,
    reading:
      r.total === 0
        ? 'Nothing has been raised from this mine yet. An anomaly can open an investigation without leaving the evidence.'
        : 'Records are linked to the observation that raised them, so the evidence stays attached.',
    limits: 'Records only include work created inside this organisation.',
    followUps: ['Open records', 'Create an investigation', 'What needs review?'],
  };
}

function summaryAnswer(snapshot) {
  const p = snapshot.primary;
  const alerts = snapshot.alerts;
  return {
    text:
      `${snapshot.mine.name} is being monitored across ${snapshot.coverage.zonesReporting} zones. ` +
      `The most significant signal is ${p.zoneLabel}: ${p.ground.value}mm displacement, ${Math.abs(p.ground.delta)}mm from baseline. ` +
      `${alerts.length} item${alerts.length === 1 ? '' : 's'} ${alerts.length === 1 ? 'is' : 'are'} open, ${alerts.filter((a) => a.severity === 'review').length} needing review.`,
    reading:
      snapshot.headline.detail,
    limits: snapshot.provenance.limitations,
    followUps: ['What needs review?', 'How is the ground moving?', 'How much rain fell?'],
  };
}

export function answer(snapshot, question, context = '') {
  const topic = topicOf(`${question} ${context}`);
  const handlers = {
    ground: groundAnswer,
    slope: slopeAnswer,
    rainfall: rainfallAnswer,
    water: rainfallAnswer,
    air: airAnswer,
    environmental: environmentalAnswer,
    coverage: coverageAnswer,
    records: recordsAnswer,
    summary: summaryAnswer,
  };
  const body = (handlers[topic] || summaryAnswer)(snapshot);
  return {
    topic,
    ...body,
    evidence: evidenceFrom(snapshot, topic),
    confidence: snapshot.primary.confidence,
    context,
    generatedAt: new Date().toISOString(),
  };
}
