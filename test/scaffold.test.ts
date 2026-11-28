import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rewritePackageJson, validateProjectName } from '../src/scaffold.js';

describe('validateProjectName', () => {
  it('accepts an npm-safe directory name', () => expect(validateProjectName('my-api')).toBe('my-api'));
  it.each(['MyApi', '../escape', 'my_api', '-api', 'api-'])('rejects unsafe name %s', (name) => {
    expect(() => validateProjectName(name)).toThrow();
  });
});

describe('rewritePackageJson', () => {
  it('makes the generated project private and removes template publishing metadata', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'create-salnor-app-'));
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name: 'template', version: '1.0.0', repository: {}, homepage: 'x', bugs: {} }));
    await rewritePackageJson(directory, 'my-api');
    expect(JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))).toMatchObject({ name: 'my-api', private: true, version: '0.1.0' });
  });
});
