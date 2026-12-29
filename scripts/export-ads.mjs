#!/usr/bin/env node
// Export all Vynqo ad media into one zip file. Uses Node built-ins only.
// Usage: npm run export:ads   (or: node scripts/export-ads.mjs [--out <file.zip>])

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOP = 'vynqo-ad-assets';
const TEXT_RE = /\.(svg|md|json|css)$/i;

function outPathFromArgs(argv) {
  const i = argv.indexOf('--out');
  if (i !== -1 && argv[i + 1]) return path.resolve(process.cwd(), argv[i + 1]);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node scripts/export-ads.mjs [--out <file.zip>]');
    console.log('Default output: export/vynqo-ad-assets.zip');
    process.exit(0);
  }
  return path.join(ROOT, 'export', 'vynqo-ad-assets.zip');
}

// ---- collect files ---------------------------------------------------------

const items = [];

function addFile(group, zipDir, full, name = path.basename(full)) {
  if (!fs.existsSync(full)) return;
  items.push({ group, name: [TOP, zipDir, name].filter(Boolean).join('/'), full });
}

function addDir(group, relDir, zipDir, filter) {
  const dir = path.join(ROOT, relDir);
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir).sort()) {
    if (!filter(name)) continue;
    addFile(group, zipDir, path.join(dir, name), name);
  }
}

addFile('docs', '', path.join(ROOT, 'Advertisement/README.md'), 'README.md');
addDir('posters', 'Advertisement/posters', 'posters', (n) => n.endsWith('.png'));
addDir('posters', 'Advertisement/posters/src', 'posters/src', (n) => n.endsWith('.svg'));
addDir('video', 'Advertisement/video', 'video', (n) => /\.(mp4|jpg|wav)$/i.test(n));
addDir('brand', 'brand', 'brand', (n) => /^logo.*\.svg$/i.test(n) || n === 'tokens.json' || n === 'tokens.css');
addDir('brand', 'brand/fonts', 'brand/fonts', (n) => n.endsWith('.ttf'));

if (items.length === 0) {
  console.error('No ad files found. Run this from the repository root.');
  process.exit(1);
}

// ---- zip helpers -----------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const year = Math.max(1980, d.getFullYear());
  const date = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const data = fs.readFileSync(entry.full);
    const method = TEXT_RE.test(entry.name) ? 8 : 0; // deflate text, store media
    const body = method === 8 ? zlib.deflateRawSync(data, { level: 9 }) : data;
    const name = Buffer.from(entry.name, 'utf8');
    const crc = crc32(data);
    const { time, date } = dosDateTime(fs.statSync(entry.full).mtime);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4); // version made by
    cd.writeUInt16LE(20, 6); // version needed
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(time, 12);
    cd.writeUInt16LE(date, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42); // local header offset
    centralParts.push(cd, name);

    offset += local.length + name.length + body.length;
  }

  const central = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(central.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, central, eocd]);
}

// ---- write -----------------------------------------------------------------

const out = outPathFromArgs(process.argv.slice(2));
const zip = buildZip(items);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zip);

const counts = {};
for (const item of items) counts[item.group] = (counts[item.group] || 0) + 1;
const mb = (zip.length / 1024 / 1024).toFixed(1);
console.log(`Exported ${items.length} files (${mb} MB) to ${path.relative(process.cwd(), out)}`);
console.log(
  `  posters: ${counts.posters || 0} files, video/audio: ${counts.video || 0} files, ` +
    `brand: ${counts.brand || 0} files, docs: ${counts.docs || 0} file`
);
