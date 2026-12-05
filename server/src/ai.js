/**
 * CAIMEX gateway for Ask SIMORA.
 *
 * All model traffic goes through CAIMEX's OpenAI-compatible Chat Completions
 * endpoint. The prompt is built from the same computed snapshot the interface
 * renders, so the model can only explain numbers the platform actually holds.
 * If the key is absent or the gateway fails, the deterministic grounded answer
 * is returned unchanged — the assistant never invents a reply.
 */
import { answer } from './assistant.js';

const DEFAULT_BASE_URL = 'https://api.caimex.ai/v1';
const DEFAULT_MODEL = 'caimex/auto';

function readConfig(env = {}) {
  const read = (key) => env?.[key] || (typeof process !== 'undefined' ? process.env?.[key] : '') || '';
  return {
    apiKey: read('CAIMEX_API_KEY'),
    baseUrl: (read('CAIMEX_BASE_URL') || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    model: read('CAIMEX_DEFAULT_MODEL') || DEFAULT_MODEL,
  };
}

function evidenceFor(snapshot) {
  const p = snapshot.primary;
  return {
    mine: {
      name: snapshot.mine.name,
      location: snapshot.mine.location,
      commodity: snapshot.mine.commodity,
      type: snapshot.mine.type,
      areaHa: snapshot.mine.areaHa,
    },
    status: {
      needsReview: snapshot.status.needsReview,
      confidence: snapshot.status.confidence,
      asOf: snapshot.status.asOf,
      evidence: snapshot.status.evidence,
    },
    primary: {
      zone: `${p.zoneLabel} — ${p.zoneName}`,
      ground: p.ground,
      rainfall: p.rainfall,
      water: p.water,
      vegetation: p.vegetation,
      air: p.air,
      fos: p.fos,
      seismic: p.seismic,
      coverage: p.coverage,
      confidence: p.confidence,
      latest: p.latest,
    },
    alerts: snapshot.alerts.slice(0, 6).map((alert) => ({
      title: alert.title,
      detail: alert.detail,
      severity: alert.severity,
      zone: alert.zoneLabel,
      category: alert.category,
    })),
    coverage: snapshot.coverage,
    records: snapshot.records,
    provenance: snapshot.provenance,
  };
}

const SYSTEM_PROMPT = [
  "You are SIMORA's mining intelligence assistant.",
  'Answer only from the GROUNDED EVIDENCE supplied. Never invent a measurement, date, zone or event.',
  'Keep the distinction between an observed measurement, a derived interpretation, a statistical anomaly and a confirmed hazard. An anomaly is never a confirmed hazard.',
  'Reply with JSON only, no markdown fence, matching this shape:',
  '{"text": "2-4 sentences citing the actual numbers", "reading": "what it means in plain language, including uncertainty", "limits": "the specific limits of this evidence", "followUps": ["three short follow-up questions"]}',
].join(' ');

function parseReply(content) {
  const text = String(content || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      text: typeof parsed.text === 'string' ? parsed.text : '',
      reading: typeof parsed.reading === 'string' ? parsed.reading : '',
      limits: typeof parsed.limits === 'string' ? parsed.limits : '',
      followUps: Array.isArray(parsed.followUps)
        ? parsed.followUps.filter((item) => typeof item === 'string').slice(0, 3)
        : [],
    };
  } catch {
    return null;
  }
}

export async function generateAnswer({ snapshot, question, context = '', env = {}, fetchImpl = globalThis.fetch }) {
  const grounded = answer(snapshot, question, context);
  const { apiKey, baseUrl, model } = readConfig(env);
  if (!apiKey || typeof fetchImpl !== 'function') {
    return { ...grounded, source: 'grounded' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 700,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              `Question: ${question}`,
              `Screen context: ${context || `${snapshot.mine.name} overview`}`,
              `Grounded evidence: ${JSON.stringify(evidenceFor(snapshot))}`,
            ].join('\n'),
          },
        ],
      }),
    });

    if (!response.ok) return { ...grounded, source: 'grounded' };
    const data = await response.json();
    const parsed = parseReply(data?.choices?.[0]?.message?.content);
    if (!parsed?.text) return { ...grounded, source: 'grounded' };

    return {
      ...grounded,
      text: parsed.text,
      reading: parsed.reading || grounded.reading,
      limits: parsed.limits || grounded.limits,
      followUps: parsed.followUps.length ? parsed.followUps : grounded.followUps,
      source: 'caimex',
      model: data?.model || model,
    };
  } catch (error) {
    if (typeof console !== 'undefined') console.warn('[caimex] gateway failed, using grounded answer:', error?.message || error);
    return { ...grounded, source: 'grounded' };
  } finally {
    clearTimeout(timer);
  }
}
