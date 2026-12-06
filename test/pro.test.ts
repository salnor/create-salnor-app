import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { downloadPro, ORGANIZATION_ID, validateLicenseFormat } from '../src/pro.js';

const key = 'SOLO-FAKE-KEY-12345';
const license = { organization_id: ORGANIZATION_ID, status: 'granted' };
const archive = Buffer.from('test archive bytes');
const hash = createHash('sha256').update(archive).digest('hex');
function response(body: unknown, status = 200): Response { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }); }

describe('Pro download', () => {
  it('validates a license and checks the downloaded ZIP hash', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(license)).mockResolvedValueOnce(new Response(archive, { headers: { 'X-Kit-SHA256': hash } }));
    expect(await downloadPro(key, fetcher as typeof fetch)).toEqual(archive);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0][0]).not.toContain(key);
    expect(fetcher.mock.calls[1][0]).not.toContain(key);
  });
  it('rejects absent and invalid keys without network access', async () => {
    const fetcher = vi.fn();
    expect(validateLicenseFormat('')).toBe(false);
    await expect(downloadPro('', fetcher as typeof fetch)).rejects.toThrow('valid Salnor Kit license');
    expect(fetcher).not.toHaveBeenCalled();
    await expect(downloadPro(key, vi.fn().mockResolvedValue(response({}, 404)) as typeof fetch)).rejects.toThrow('valid Salnor Kit license');
  });
  it.each([{ ...license, status: 'revoked' }, { ...license, organization_id: 'wrong-org' }])('rejects revoked or wrong-organization licenses', async (value) => {
    const fetcher = vi.fn().mockResolvedValue(response(value));
    await expect(downloadPro(key, fetcher as typeof fetch)).rejects.toThrow('valid Salnor Kit license');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects a tampered archive', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(license)).mockResolvedValueOnce(new Response(Buffer.from('tampered'), { headers: { 'X-Kit-SHA256': hash } }));
    await expect(downloadPro(key, fetcher as typeof fetch)).rejects.toThrow('checksum failed');
  });
  it('offers the portal if the Worker has not been deployed', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(license)).mockResolvedValueOnce(new Response('', { status: 404 }));
    await expect(downloadPro(key, fetcher as typeof fetch)).rejects.toThrow('https://polar.sh/salnor/portal');
  });
  it('provides the customer portal when network delivery fails', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('network error containing private data'));
    await expect(downloadPro(key, fetcher as typeof fetch)).rejects.toThrow('https://polar.sh/salnor/portal');
  });
});
