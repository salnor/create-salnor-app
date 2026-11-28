import { mkdtemp, readFile, writeFile, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rewritePackageJson, scaffold, validateProjectName } from '../src/scaffold.js';

describe('validateProjectName', () => {
  it('accepts an npm-safe directory name', () => expect(validateProjectName('my-api')).toBe('my-api'));
  it.each(['MyApi', '../escape', 'my_api', '-api', 'api-', 'con', 'nul', 'com1', 'lpt9'])('rejects unsafe name %s', (name) => {
    expect(() => validateProjectName(name)).toThrow();
  });
});

describe('rewritePackageJson', () => {
  it('makes the generated project private and removes template publishing metadata', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'create-salnor-app-'));
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name: 'template', version: '1.0.0', repository: {}, homepage: 'x', bugs: {} }));
    await rewritePackageJson(directory, 'my-api');
    const result = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
    expect(result).toMatchObject({ name: 'my-api', private: true, version: '0.1.0' });
    expect(result).not.toHaveProperty('repository');
    expect(result).not.toHaveProperty('homepage');
    expect(result).not.toHaveProperty('bugs');
  });
});

describe('scaffold', () => {
  it('creates a project from the bundled template without network access', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'salnor-scaffold-'));
    const destination = await scaffold({ cwd, projectName: 'my-api', env: true });
    const result = JSON.parse(await readFile(join(destination, 'package.json'), 'utf8'));
    expect(result).toMatchObject({ name: 'my-api', private: true });
    expect(await readFile(join(destination, '.env'), 'utf8')).toBe(await readFile(join(destination, '.env.example'), 'utf8'));
    expect(await readFile(join(destination, '.gitignore'), 'utf8')).toContain('node_modules');
    expect(await readFile(join(destination, '.github', 'workflows', 'ci.yml'), 'utf8')).toContain('CI');
    await expect(readFile(join(destination, '.github', 'workflows', 'release.yml'))).rejects.toThrow();
  });

  it('refuses nonempty and symlink destinations', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'salnor-scaffold-'));
    await mkdir(join(cwd, 'occupied'));
    await writeFile(join(cwd, 'occupied', 'keep'), 'data');
    await expect(scaffold({ cwd, projectName: 'occupied', env: false })).rejects.toThrow('non-empty');
    if (process.platform !== 'win32') {
      await symlink(join(cwd, 'occupied'), join(cwd, 'linked'));
      await expect(scaffold({ cwd, projectName: 'linked', env: false })).rejects.toThrow('real directory');
    }
  });
});
