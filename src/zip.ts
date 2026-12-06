import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import * as yauzl from 'yauzl';

const MAX_FILE = 5 * 1024 * 1024;
const MAX_TOTAL = 50 * 1024 * 1024;
const MAX_ENTRIES = 5000;

export async function extractKitZip(buffer: Buffer, destination: string): Promise<void> {
  if (buffer.length > MAX_TOTAL) throw new Error('Kit archive is too large.');
  const zip = await new Promise<yauzl.ZipFile>((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, autoClose: false, strictFileNames: true, validateEntrySizes: true }, (error, file) => error || !file ? reject(error || new Error('Invalid ZIP')) : resolve(file));
  });
  const seen = new Set<string>();
  let root = '';
  let total = 0;
  let entries = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = (error: unknown) => { zip.close(); reject(error); };
      zip.on('error', fail);
      zip.on('end', resolve);
      zip.on('entry', (entry: yauzl.Entry) => {
        void (async () => {
          if (++entries > MAX_ENTRIES) throw new Error('Kit archive has too many entries.');
          const name = entry.fileName;
          if (!root) { const match = /^(salnor-kit-\d+\.\d+\.\d+)\//.exec(name); if (!match) throw new Error('Invalid kit archive root.'); root = `${match[1]}/`; }
          if (!name.startsWith(root) || name.includes('\\') || name.includes('\0')) throw new Error('Invalid kit archive path.');
          const relative = name.slice(root.length);
          if (!relative) { zip.readEntry(); return; }
          const parts = relative.replace(/\/$/, '').split('/');
          if (parts.some((part) => !part || part === '.' || part === '..' || /[:<>"|?*]/.test(part) || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) throw new Error('Invalid kit archive path.');
          if (parts.some((part) => ['.git', 'node_modules', '.env', '.env.test'].includes(part.toLowerCase()))) throw new Error('Kit archive contains excluded files.');
          const isDirectory = name.endsWith('/');
          const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
          if (mode !== 0 && mode !== (isDirectory ? 0o040000 : 0o100000)) throw new Error('Kit archive contains an unsupported file type.');
          const identity = parts.join('/').toLowerCase();
          if (seen.has(identity)) throw new Error('Kit archive contains duplicate entries.');
          seen.add(identity);
          const target = join(destination, ...parts);
          if (isDirectory) await mkdir(target, { recursive: true });
          else {
            total += entry.uncompressedSize;
            if (entry.uncompressedSize > MAX_FILE || total > MAX_TOTAL) throw new Error('Kit archive is too large.');
            await mkdir(dirname(target), { recursive: true });
            const stream = await new Promise<NodeJS.ReadableStream>((ok, no) => zip.openReadStream(entry, (error, value) => error || !value ? no(error || new Error('Invalid ZIP entry')) : ok(value)));
            await pipeline(stream, createWriteStream(target, { flags: 'wx', mode: 0o600 }));
          }
          zip.readEntry();
        })().catch(fail);
      });
      zip.readEntry();
    });
  } finally { zip.close(); }
}
