#!/usr/bin/env node
import { scaffold, validateProjectName } from './scaffold.js';
import { downloadPro, promptLicenseKey } from './pro.js';
import { createRequire } from 'node:module';
import { runtimeAdvice } from './runtime-advice.js';

const usage = `Usage: npx create-salnor-app <project-name> [--no-env] [--pro]\n\nOptions:\n  --help     Show this help\n  --version  Show the CLI version\n  --no-env   Do not copy .env.example to .env\n  --pro      Create from a licensed Salnor Kit archive`;
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(usage);
} else if (args.includes('--version') || args.includes('-v')) {
  console.log((createRequire(import.meta.url)('../package.json') as { version: string }).version);
} else {
  const positional = args.filter((arg) => !arg.startsWith('-'));
  const unknown = args.filter((arg) => arg.startsWith('-') && arg !== '--no-env' && arg !== '--pro');
  if (unknown.length > 0 || positional.length !== 1 || (args.includes('--pro') && args.includes('--no-env'))) {
    console.error(usage);
    process.exitCode = 1;
  } else {
    try {
      validateProjectName(positional[0]);
      const pro = args.includes('--pro');
      const archive = pro ? await downloadPro(process.env.SALNOR_LICENSE_KEY || await promptLicenseKey()) : undefined;
      const directory = await scaffold({ env: !args.includes('--no-env'), projectName: positional[0], archive });
      console.log(`Created ${directory}`);
      console.log('\nNext steps:');
      for (const message of await runtimeAdvice(process.versions.node, process.env.PATH ?? '')) console.log(message);
      console.log(`  cd ${positional[0]}`);
      if (args.includes('--no-env')) console.log('  Copy .env.example to .env');
      console.log('  pnpm install');
      if (pro) console.log('  pnpm setup');
      console.log('  pnpm dev');
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Could not create project.');
      process.exitCode = 1;
    }
  }
}
