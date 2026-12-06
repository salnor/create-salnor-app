export function zipFixture(files: { name: string; text: string; mode?: number }[]): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name);
    const data = Buffer.from(file.text);
    let crc = 0xffffffff;
    for (const byte of data) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    crc = (crc ^ 0xffffffff) >>> 0;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(name.length, 26);
    const meta = Buffer.alloc(46);
    meta.writeUInt32LE(0x02014b50, 0); meta.writeUInt16LE((3 << 8) | 20, 4); meta.writeUInt16LE(20, 6);
    meta.writeUInt32LE(crc, 16); meta.writeUInt32LE(data.length, 20); meta.writeUInt32LE(data.length, 24);
    meta.writeUInt16LE(name.length, 28); meta.writeUInt32LE(((file.mode ?? 0o100644) << 16) >>> 0, 38); meta.writeUInt32LE(offset, 42);
    local.push(head, name, data); central.push(meta, name); offset += head.length + name.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dir, end]);
}
