import { createHash, timingSafeEqual } from 'node:crypto';
import { stdin, stderr } from 'node:process';

export const ORGANIZATION_ID = '4e49accc-a013-4dda-a9c5-6c5a74e39990';
export const CUSTOMER_PORTAL = 'https://polar.sh/salnor/portal';
const LICENSE_ENDPOINT = 'https://api.polar.sh/v1/customer-portal/license-keys/validate';
const DOWNLOAD_ENDPOINT = 'https://salnor.dev/api/kit/download';
const MAX_ZIP = 50 * 1024 * 1024;
const invalid = 'Pro requires a valid Salnor Kit license. Get one at https://salnor.dev/kit';
const unavailable = `Unable to validate or download the kit. Try again or use your Polar customer portal: ${CUSTOMER_PORTAL}`;

export function validateLicenseFormat(key: string): boolean {
  return /^(SOLO|TEAM)-[A-Za-z0-9-]{8,190}$/.test(key);
}

export async function promptLicenseKey(): Promise<string> {
  if (!stdin.isTTY || !stderr.isTTY) throw new Error(invalid);
  return new Promise((resolve, reject) => {
    let key = '';
    const previous = stdin.isRaw;
    const cleanup = () => { stdin.off('data', onData); stdin.setRawMode(previous); stdin.pause(); stderr.write('\n'); };
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003' || char === '\u0004') { cleanup(); reject(new Error(invalid)); return; }
        if (char === '\r' || char === '\n') { cleanup(); resolve(key); return; }
        if (char === '\u007f' || char === '\b') key = key.slice(0, -1);
        else if (/^[A-Za-z0-9-]$/.test(char) && key.length < 200) key += char;
      }
    };
    stderr.write('Salnor Kit license key: ');
    stdin.setRawMode(true); stdin.on('data', onData); stdin.resume();
  });
}

export async function downloadPro(key: string, fetcher: typeof fetch = fetch): Promise<Buffer> {
  if (!validateLicenseFormat(key)) throw new Error(invalid);
  let check: Response;
  try {
    check = await fetcher(LICENSE_ENDPOINT, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, organization_id: ORGANIZATION_ID }), signal: AbortSignal.timeout(10000) });
  } catch { throw new Error(unavailable); }
  if ([400, 403, 404, 422].includes(check.status)) throw new Error(invalid);
  if (!check.ok) throw new Error(unavailable);
  let license: { status?: string; organization_id?: string; expires_at?: string | null };
  try { license = await check.json() as typeof license; } catch { throw new Error(unavailable); }
  if (!license || typeof license !== 'object') throw new Error(unavailable);
  if (license.status !== 'granted' || license.organization_id !== ORGANIZATION_ID || (license.expires_at && (!Number.isFinite(Date.parse(license.expires_at)) || Date.parse(license.expires_at) <= Date.now()))) throw new Error(invalid);
  let response: Response;
  try {
    response = await fetcher(DOWNLOAD_ENDPOINT, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }), signal: AbortSignal.timeout(30000) });
  } catch { throw new Error(unavailable); }
  if ([400, 401, 403, 422].includes(response.status)) throw new Error(invalid);
  if (!response.ok || !response.body) throw new Error(unavailable);
  const expected = response.headers.get('x-kit-sha256');
  if (!expected || !/^[a-f0-9]{64}$/i.test(expected)) throw new Error(unavailable);
  const claimedLength = Number(response.headers.get('content-length') || 0);
  if (!Number.isFinite(claimedLength) || claimedLength < 0 || claimedLength > MAX_ZIP) throw new Error('Kit archive is too large.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_ZIP) { await reader.cancel(); throw new Error('Kit archive is too large.'); }
      chunks.push(value);
    }
  } catch (error) { if (error instanceof Error && error.message === 'Kit archive is too large.') throw error; throw new Error(unavailable); }
  const buffer = Buffer.concat(chunks);
  const actual = createHash('sha256').update(buffer).digest();
  if (!timingSafeEqual(actual, Buffer.from(expected, 'hex'))) throw new Error(`Kit archive checksum failed. Download it from your Polar customer portal: ${CUSTOMER_PORTAL}`);
  return buffer;
}
