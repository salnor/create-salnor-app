import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { delimiter, join } from 'node:path';

export async function runtimeAdvice(nodeVersion: string, searchPath: string, platform = process.platform): Promise<string[]> {
  const messages: string[] = [];
  if (Number.parseInt(nodeVersion.split('.')[0], 10) < 26) {
    messages.push('The generated project needs Node 26+. Install it from https://nodejs.org/ before running the app.');
  }
  const names = platform === 'win32' ? ['pnpm.cmd', 'pnpm.exe', 'pnpm'] : ['pnpm'];
  let found = false;
  for (const directory of searchPath.split(delimiter).filter(Boolean)) {
    for (const name of names) {
      try { await access(join(directory, name), platform === 'win32' ? constants.F_OK : constants.X_OK); found = true; break; } catch { /* Try the next PATH entry. */ }
    }
    if (found) break;
  }
  if (!found) messages.push('Install pnpm 12 with: npm install -g pnpm@12.18.0');
  return messages;
}
