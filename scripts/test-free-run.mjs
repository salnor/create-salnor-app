import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const cwd = await mkdtemp(join(tmpdir(), 'salnor-free-test-'));
try {
  const guard = join(cwd, 'no-network.mjs');
  await writeFile(guard, 'globalThis.fetch = () => { throw new Error("Free mode attempted a network request"); };\n');
  const result = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, resolve('dist/cli.js'), 'my-api'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /salnor\.dev|upgrade|need auth|\bpro\b/i);
  const readme = await readFile(join(cwd, 'my-api', 'README.md'), 'utf8');
  assert.equal((readme.match(/https:\/\/salnor\.dev\/kit/g) || []).length, 1);
  assert.match(readme, /Upgrade to Salnor Kit/);
  console.log('Free CLI: bundled template, no fetch and no promotional output.');
} finally { await rm(cwd, { recursive: true, force: true }); }
