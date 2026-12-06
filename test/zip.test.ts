import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractKitZip } from '../src/zip.js';
import { zipFixture } from './zip-fixture.js';

describe('paid archive extraction', () => {
  it('extracts regular files into the selected directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'salnor-zip-'));
    try {
      const archive = zipFixture([{ name: 'salnor-kit-1.3.4/package.json', text: '{"name":"kit"}' }]);
      await extractKitZip(archive, dir);
      expect(await readFile(join(dir, 'package.json'), 'utf8')).toContain('kit');
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it.each([
    { name: 'salnor-kit-1.3.4/../escape', mode: 0o100644 },
    { name: 'salnor-kit-1.3.4/link', mode: 0o120777 },
    { name: 'salnor-kit-1.3.4/.env', mode: 0o100644 },
    { name: 'salnor-kit-1.3.4/CON.txt', mode: 0o100644 },
    { name: 'salnor-kit-1.3.4/C:/escape', mode: 0o100644 },
  ])('rejects traversal, symlinks and secret files', async ({ name, mode }) => {
    const dir = await mkdtemp(join(tmpdir(), 'salnor-zip-'));
    try { await expect(extractKitZip(zipFixture([{ name, text: 'bad', mode }]), dir)).rejects.toThrow(); }
    finally { await rm(dir, { recursive: true, force: true }); }
  });
});
