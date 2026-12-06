import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractKitZip } from './zip.js';

const template = fileURLToPath(new URL('../template/', import.meta.url));
const maxFile = 5 * 1024 * 1024;
const maxTotal = 50 * 1024 * 1024;

export interface ScaffoldOptions { env: boolean; projectName: string; cwd?: string; archive?: Buffer }

export function validateProjectName(value: string): string {
  if (!/^[a-z0-9][a-z0-9-]{0,213}$/.test(value) || value.endsWith('-') || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(value)) {
    throw new Error('Project name must be an npm-safe, non-reserved directory name.');
  }
  return value;
}

async function requireFile(path: string): Promise<void> {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error(`Expected a regular file: ${basename(path)}`);
}

export async function rewritePackageJson(directory: string, projectName: string): Promise<void> {
  const path = resolve(directory, 'package.json');
  await requireFile(path);
  const packageJson = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
  packageJson.name = projectName;
  packageJson.version = '0.1.0';
  packageJson.private = true;
  delete packageJson.repository;
  delete packageJson.homepage;
  delete packageJson.bugs;
  await writeFile(path, `${JSON.stringify(packageJson, null, 2)}\n`);
}

async function copyTemplate(source: string, target: string, depth = 0, total = { value: 0 }): Promise<void> {
  if (depth > 64) throw new Error('Template exceeds the maximum depth.');
  await mkdir(target, { recursive: true });
  for (const name of await readdir(source)) {
    if (name === '.git' || name === 'releases' || (name === 'release.yml' && source.endsWith(join('.github', 'workflows')))) continue;
    const from = join(source, name);
    const to = join(target, name);
    const entry = await lstat(from);
    if (entry.isSymbolicLink()) throw new Error('Template contains a symbolic link.');
    if (entry.isDirectory()) await copyTemplate(from, to, depth + 1, total);
    else if (entry.isFile()) {
      total.value += entry.size;
      if (entry.size > maxFile || total.value > maxTotal) throw new Error('Template is too large.');
      await copyFile(from, to);
    } else throw new Error('Template contains an unsupported file type.');
  }
}

export async function scaffold(options: ScaffoldOptions): Promise<string> {
  const projectName = validateProjectName(options.projectName);
  const cwd = resolve(options.cwd ?? process.cwd());
  const destination = resolve(cwd, projectName);
  if (dirname(destination) !== cwd || basename(destination) !== projectName) throw new Error('Invalid project directory.');
  let existing = false;
  try {
    const info = await lstat(destination);
    if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Destination must be a real directory.');
    if ((await readdir(destination)).length) throw new Error(`Refusing to overwrite non-empty directory: ${projectName}`);
    existing = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const temporary = await mkdtemp(join(cwd, '.create-salnor-app-'));
  try {
    if (options.archive) await extractKitZip(options.archive, temporary);
    else {
      await copyTemplate(template, temporary);
      await rename(join(temporary, 'gitignore.template'), join(temporary, '.gitignore'));
    }
    await rewritePackageJson(temporary, projectName);
    if (options.env && !options.archive) {
      await requireFile(join(temporary, '.env.example'));
      await copyFile(join(temporary, '.env.example'), join(temporary, '.env'));
    }
    if (existing) await rmdir(destination);
    await rename(temporary, destination);
    return destination;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
