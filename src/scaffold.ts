import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import * as tar from 'tar';

const templateUrl = 'https://api.github.com/repos/salnor/salnor-kit-lite/tarball/main';
const excludedPaths = new Set(['.github', '.git', 'releases']);

export interface ScaffoldOptions {
  env: boolean;
  projectName: string;
  cwd?: string;
}

export function validateProjectName(value: string): string {
  if (!/^[a-z0-9][a-z0-9-]{0,213}$/.test(value) || value.endsWith('-')) {
    throw new Error('Project name must use lowercase letters, numbers, and hyphens only.');
  }
  return value;
}

export async function rewritePackageJson(directory: string, projectName: string): Promise<void> {
  const path = resolve(directory, 'package.json');
  const packageJson = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
  packageJson.name = projectName;
  packageJson.version = '0.1.0';
  packageJson.private = true;
  delete packageJson.repository;
  delete packageJson.homepage;
  delete packageJson.bugs;
  await writeFile(path, `${JSON.stringify(packageJson, null, 2)}\n`);
}

export async function scaffold(options: ScaffoldOptions): Promise<string> {
  const projectName = validateProjectName(options.projectName);
  const cwd = resolve(options.cwd ?? process.cwd());
  const destination = resolve(cwd, projectName);
  if (dirname(destination) !== cwd || basename(destination) !== projectName) {
    throw new Error('Project directory must be directly inside the current directory.');
  }

  try {
    if ((await readdir(destination)).length > 0) {
      throw new Error(`Refusing to overwrite non-empty directory: ${projectName}`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    await mkdir(destination, { recursive: true });
  }

  const response = await fetch(templateUrl, { headers: { 'user-agent': 'create-salnor-app' } });
  if (!response.ok || !response.body) throw new Error(`Could not download Salnor Kit Lite (${response.status}).`);
  await tar.extract({
    cwd: destination,
    filter: (path) => !path.split('/').slice(1).some((part) => excludedPaths.has(part)),
    input: response.body,
    strip: 1,
  });

  await Promise.all([...excludedPaths].map((path) => rm(resolve(destination, path), { force: true, recursive: true })));
  await rewritePackageJson(destination, projectName);
  if (options.env) await cp(resolve(destination, '.env.example'), resolve(destination, '.env'));
  return destination;
}
