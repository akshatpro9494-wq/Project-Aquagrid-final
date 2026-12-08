import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const rateScript = "local a=redis.call('INCR',KEYS[1]); if a==1 then redis.call('EXPIRE',KEYS[1],60) end; if a>6 then return 0 end; local b=redis.call('INCR',KEYS[2]); if b==1 then redis.call('EXPIRE',KEYS[2],86400) end; if b>40 then return 0 end; return 1";

async function allow(req) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Rate limiter unavailable');
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || 'unknown').split(',')[0].trim();
  const hash = createHash('sha256').update(ip).digest('hex').slice(0, 24);
  const now = Date.now();
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', rateScript, '2', 'aquagrid:chat:v1:minute:' + Math.floor(now / 60000) + ':' + hash, 'aquagrid:chat:v1:day:' + Math.floor(now / 86400000)]),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('Rate limiter unavailable');
  const data = await response.json();
  if (data.error || typeof data.result !== 'number') throw new Error('Rate limiter unavailable');
  return data.result === 1;
}

function seedContext() {
  const names = ['meta', 'incidents', 'plants', 'tanks', 'zones', 'tankers'];
  return Object.fromEntries(names.map(name => [name, JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name + '.json'), 'utf8'))]));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST required' });
  }
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.CLAUDE_MODEL;
  const base = process.env.ANTHROPIC_BASE_URL;
  if (!key || !model || !base) return res.status(503).json({ error: 'Assistant not configured' });
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch { return res.status(400).json({ error: 'Invalid JSON' }); }
  if (!body || typeof body.query !== 'string' || !body.query.trim() || body.query.length > 1000)
    return res.status(400).json({ error: 'Question required, maximum 1000 characters' });
  try {
    if (!(await allow(req))) return res.status(429).json({ error: 'Assistant limit reached; local help available' });
    const context = seedContext();
    const system = 'You are AquaGrid, a Jabalpur water-disruption decision-support assistant. Answer only AquaGrid, water disruption, household water planning, and data provenance questions. Use the dated seed data below as evidence, not live telemetry. Never infer live water availability, water potability, verified restoration, or official emergency instructions. Distinguish VERIFIED_PUBLIC, PUBLIC_OLD, SYNTHETIC, USER_ENTERED and MODEL_OUTPUT. State uncertainty and dates, cite source names/URLs when present. Do not invent facts or links. Explain that admin features and tanker planning are demonstrations. Priority formula: (P × S × D × V × E) / (1 + R / R_ref), D=1+hours/24, R_ref defaults to 15 L/person. Be concise. Respond in ' + (body.language === 'hi' ? 'Hindi' : 'English') + '. Today: ' + new Date().toISOString() + '. Seed dataset: ' + JSON.stringify(context);
    const upstream = await fetch(base.replace(/\/$/, '') + '/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 500, system, messages: [{ role: 'user', content: body.query.trim() }] }),
      signal: AbortSignal.timeout(18000),
    });
    if (!upstream.ok) {
      console.warn('AquaGrid chatbot upstream HTTP', upstream.status);
      return res.status(502).json({ error: 'Assistant provider unavailable' });
    }
    const result = await upstream.json();
    const text = Array.isArray(result.content) ? result.content.filter(x => x.type === 'text' && typeof x.text === 'string').map(x => x.text).join('\n').trim() : '';
    if (!text) return res.status(502).json({ error: 'Empty assistant response' });
    return res.status(200).json({ text });
  } catch (error) {
    console.warn('AquaGrid chatbot request failed', error instanceof Error ? error.name : 'Error');
    return res.status(503).json({ error: 'Assistant temporarily unavailable' });
  }
}
