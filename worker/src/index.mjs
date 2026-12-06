// No request bodies, credentials, customer data or IP addresses are logged.
const ORG = '4e49accc-a013-4dda-a9c5-6c5a74e39990';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const fail = (status, message) => new Response(message, { status, headers });

async function keyDigest(secret, value) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return fail(405, 'Method not allowed');
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip || !env.POLAR_ACCESS_TOKEN || typeof env.RATE_LIMIT_HMAC_KEY !== 'string' || env.RATE_LIMIT_HMAC_KEY.length < 32 || !env.SOLO_BENEFIT_ID || !env.TEAM_BENEFIT_ID || !env.KIT_OBJECT_KEY || !/^[a-f0-9]{64}$/i.test(env.KIT_SHA256 || '') || !env.KIT_BUCKET || !env.RATE_IP || !env.RATE_KEY) return fail(503, 'Service unavailable');
    try {
      if (!(await env.RATE_IP.limit({ key: ip })).success) return fail(429, 'Too many requests');
      const length = Number(request.headers.get('content-length') || 0);
      if (length > 1024) return fail(400, 'Invalid request');
      if (!request.body) return fail(400, 'Invalid request');
      const reader = request.body.getReader();
      const chunks = [];
      let size = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1024) { await reader.cancel(); return fail(400, 'Invalid request'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      let key;
      try { key = JSON.parse(text).key; } catch { return fail(400, 'Invalid request'); }
      if (typeof key !== 'string' || !/^(SOLO|TEAM)-[A-Za-z0-9-]{8,190}$/.test(key)) return fail(401, 'Invalid license');
      if (!(await env.RATE_KEY.limit({ key: await keyDigest(env.RATE_LIMIT_HMAC_KEY, key) })).success) return fail(429, 'Too many requests');
      const upstream = await fetch('https://api.polar.sh/v1/license-keys/validate', {
        method: 'POST', headers: { Authorization: `Bearer ${env.POLAR_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, organization_id: ORG }), signal: AbortSignal.timeout(10000),
      });
      if ([400, 403, 404, 422].includes(upstream.status)) return fail(401, 'Invalid license');
      if (!upstream.ok) return fail(503, 'Service unavailable');
      const license = await upstream.json();
      const benefit = key.startsWith('SOLO-') ? env.SOLO_BENEFIT_ID : env.TEAM_BENEFIT_ID;
      if (license.organization_id !== ORG || license.status !== 'granted' || license.benefit_id !== benefit || (license.expires_at && (!Number.isFinite(Date.parse(license.expires_at)) || Date.parse(license.expires_at) <= Date.now()))) return fail(401, 'Invalid license');
      const object = await env.KIT_BUCKET.get(env.KIT_OBJECT_KEY);
      if (!object || !object.body || !Number.isSafeInteger(object.size) || object.size < 1 || object.size > 50 * 1024 * 1024) return fail(503, 'Service unavailable');
      return new Response(object.body, { status: 200, headers: { ...headers, 'Content-Type': 'application/zip', 'X-Kit-SHA256': env.KIT_SHA256.toLowerCase(), 'Content-Length': String(object.size) } });
    } catch {
      return fail(503, 'Service unavailable');
    }
  },
};
