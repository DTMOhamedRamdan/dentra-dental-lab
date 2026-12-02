import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildZipBuffer, collectProjectEntries, crc32 } from './zipProject';

test('crc32 matches standard IEEE 802.3 checksum', () => {
  assert.equal(crc32(Buffer.from('123456789', 'utf8')), 0xcbf43926);
});

test('buildZipBuffer produces valid ZIP signature and EOCD entry count', () => {
  const zip = buildZipBuffer([
    { name: 'hello.txt', data: Buffer.from('DENTRA Dental Lab', 'utf8') },
    { name: '.github/workflows/build.yml', data: Buffer.from('name: test\n', 'utf8') },
  ]);

  // Local file header signature PK\x03\x04
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  // EOCD signature at tail (no zip comment)
  const eocdOffset = zip.length - 22;
  assert.equal(zip.readUInt32LE(eocdOffset), 0x06054b50);
  assert.equal(zip.readUInt16LE(eocdOffset + 8), 2);
  assert.equal(zip.readUInt16LE(eocdOffset + 10), 2);
});

test('collectProjectEntries includes workflow and android files while excluding node_modules and screenshots', () => {
  const rootDir = path.resolve(process.cwd());
  const entries = collectProjectEntries(rootDir);
  const names = new Set(entries.map((e) => e.name));

  assert.ok(names.has('package.json'));
  assert.ok(names.has('capacitor.config.json'));
  assert.ok(names.has('.github/workflows/build-android-apk.yml'));
  assert.ok(names.has('android/app/src/main/AndroidManifest.xml'));
  assert.equal(names.has('public/assets/aistudio/image_7b9e3006.png'), false);
  assert.ok(
    entries.length <= 100,
    `Expected <= 100 files for 1-step GitHub web upload, got ${entries.length}`
  );
  assert.equal(
    entries.some((e) => e.name.startsWith('node_modules/') || e.name.startsWith('dist/')),
    false
  );
});
