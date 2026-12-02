import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
  mode?: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
    const nameBuf = Buffer.from(cleanName, 'utf8');
    const uncompressed = entry.data;
    const crc = crc32(uncompressed);

    const compressed =
      uncompressed.length > 0 ? zlib.deflateRawSync(uncompressed) : Buffer.alloc(0);
    const useDeflate = compressed.length < uncompressed.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? compressed : uncompressed;

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localChunks.push(localHeader, nameBuf, payload);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0x031e, 4); // version made by: Unix (3) + 3.0
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    const unixMode = (entry.mode ?? 0o100644) & 0xffff;
    centralHeader.writeUInt32LE((unixMode << 16) >>> 0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirSize = centralChunks.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, eocd]);
}

const INCLUDE_ROOT_FILES = [
  '.env.example',
  '.gitignore',
  'capacitor.config.json',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const INCLUDE_DIRS = ['.github', 'android', 'public', 'server', 'src'];

const EXCLUDED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  '.gradle',
  'build',
  'dist',
  'dev-dist',
  '.playwright-cli',
  '.aistudio',
]);

const EXCLUDED_RELATIVE_PATHS = new Set([
  'public/assets/aistudio/image_7b9e3006.png',
  'public/assets/aistudio/Gemini_Generated_Image_82acst82acst82ac_be783bca.jpg',
  'android/local.properties',
]);

const EXCLUDED_RELATIVE_PREFIXES = [
  'android/app/src/main/assets/public',
];

function walkDirectory(
  rootDir: string,
  relDir: string,
  entries: ZipEntryInput[]
): void {
  const absDir = path.join(rootDir, relDir);
  if (!fs.existsSync(absDir)) return;

  const items = fs.readdirSync(absDir, { withFileTypes: true });
  items.sort((a, b) => a.name.localeCompare(b.name));

  for (const item of items) {
    if (EXCLUDED_DIR_NAMES.has(item.name)) continue;
    const relPath = path.posix.join(relDir.replace(/\\/g, '/'), item.name);
    if (EXCLUDED_RELATIVE_PATHS.has(relPath)) continue;
    if (EXCLUDED_RELATIVE_PREFIXES.some((prefix) => relPath === prefix || relPath.startsWith(`${prefix}/`))) {
      continue;
    }

    const absPath = path.join(rootDir, relPath);
    if (item.isDirectory()) {
      walkDirectory(rootDir, relPath, entries);
    } else if (item.isFile()) {
      if (item.name.endsWith('.db') || item.name.endsWith('.log')) continue;
      const stat = fs.statSync(absPath);
      const isExecutable =
        item.name === 'gradlew' || (stat.mode & 0o111) !== 0;
      entries.push({
        name: relPath,
        data: fs.readFileSync(absPath),
        mode: isExecutable ? 0o100755 : 0o100644,
      });
    }
  }
}

export function collectProjectEntries(rootDir: string): ZipEntryInput[] {
  const entries: ZipEntryInput[] = [];

  for (const fileName of INCLUDE_ROOT_FILES) {
    const absPath = path.join(rootDir, fileName);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      entries.push({
        name: fileName,
        data: fs.readFileSync(absPath),
        mode: 0o100644,
      });
    }
  }

  for (const dirName of INCLUDE_DIRS) {
    walkDirectory(rootDir, dirName, entries);
  }

  return entries;
}

export function createProjectZipBuffer(rootDir: string): {
  buffer: Buffer;
  fileCount: number;
} {
  const entries = collectProjectEntries(rootDir);
  return {
    buffer: buildZipBuffer(entries),
    fileCount: entries.length,
  };
}
