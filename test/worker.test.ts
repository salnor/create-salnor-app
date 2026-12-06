import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error The Worker is an independently deployed JavaScript module.
import worker from '../worker/src/index.mjs';

const org = '4e49accc-a013-4dda-a9c5-6c5a74e39990';
const license = { organization_id: org, status: 'granted', benefit_id: 'solo-benefit' };
const key = 'SOLO-FAKE-KEY-12345';
const env = () => ({
  POLAR_ACCESS_TOKEN: 'fake-token', RATE_LIMIT_HMAC_KEY: 'a'.repeat(32), SOLO_BENEFIT_ID: 'solo-benefit', TEAM_BENEFIT_ID: 'team-benefit',
  KIT_OBJECT_KEY: 'current.zip', KIT_SHA256: 'a'.repeat(64),
  RATE_IP: { limit: vi.fn().mockResolvedValue({ success: true }) }, RATE_KEY: { limit: vi.fn().mockResolvedValue({ success: true }) },
  KIT_BUCKET: { get: vi.fn().mockResolvedValue({ size: 3, body: new Response('zip').body }) },
});
const request = (licenseKey = key) => new Request('https://example.test/api/kit/download', { method: 'POST', headers: { 'CF-Connecting-IP': '192.0.2.1' }, body: JSON.stringify({ key: licenseKey }) });
const upstream = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());
describe('license delivery Worker', () => {
  it('revalidates and streams only the configured object for a valid license', async () => {
    const fetcher = vi.fn().mockResolvedValue(upstream(license)); vi.stubGlobal('fetch', fetcher);
    const bindings = env(); const result = await worker.fetch(request(), bindings);
    expect(result.status).toBe(200); expect(await result.text()).toBe('zip');
    expect(result.headers.get('x-kit-sha256')).toBe('a'.repeat(64));
    expect(bindings.KIT_BUCKET.get).toHaveBeenCalledWith('current.zip');
    expect(fetcher.mock.calls[0][0]).not.toContain(key);
    expect(bindings.RATE_KEY.limit.mock.calls[0][0].key).not.toContain(key);
  });
  it('accepts a Team key only for the Team benefit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(upstream({ ...license, benefit_id: 'team-benefit' })));
    expect((await worker.fetch(request('TEAM-FAKE-KEY-12345'), env())).status).toBe(200);
  });
  it.each([{ ...license, status: 'revoked' }, { ...license, organization_id: 'other' }, { ...license, benefit_id: 'other' }])('rejects revoked, wrong-organization and wrong-benefit licenses', async (data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(upstream(data)));
    const bindings = env(); expect((await worker.fetch(request(), bindings)).status).toBe(401);
    expect(bindings.KIT_BUCKET.get).not.toHaveBeenCalled();
  });
  it('rejects invalid licenses and handles upstream network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(upstream({}, 404)).mockRejectedValueOnce(new Error('private info')));
    expect((await worker.fetch(request(), env())).status).toBe(401);
    const result = await worker.fetch(request(), env()); expect(result.status).toBe(503);
    expect(await result.text()).not.toContain('private info');
  });
  it('fails closed when configuration is missing or rate limit is hit', async () => {
    const bindings = env(); bindings.RATE_IP.limit.mockResolvedValue({ success: false });
    expect((await worker.fetch(request(), bindings)).status).toBe(429);
    expect((await worker.fetch(request(), { ...env(), SOLO_BENEFIT_ID: '' })).status).toBe(503);
    const keyLimited = env(); keyLimited.RATE_KEY.limit.mockResolvedValue({ success: false });
    expect((await worker.fetch(request(), keyLimited)).status).toBe(429);
  });
});
