#!/usr/bin/env node
// Upload all 500 wedding originals to Cloudflare R2 using the Cloudflare REST API.
// No aws-cli / sudo required — plain fetch PUTs, one per object.
//
// Resumable: existing objects with the same key are skipped, so re-runs only
// upload what is missing.
//
// Usage:
//   CF_API_TOKEN=...                     node scripts/upload-gallery-r2.mjs
//   CF_API_TOKEN_FILE=/path/to/token     node scripts/upload-gallery-r2.mjs
// Env overrides:
//   CF_ACCOUNT_ID   (default: ec5328ac4b28482ba8536375c176d4b9)
//   R2_BUCKET       (default: kennyandmorgan-photos)
//   ORIGINALS_DIR   (default: /host/mnt/media1/Media/Pics/Wedding photos)
//   UPLOAD_CONCURRENCY (default: 5)

import { readFile } from 'node:fs/promises';
import { access, stat } from 'node:fs/promises';
import { join } from 'node:path';

const API = 'https://api.cloudflare.com/client/v4';

// ---- config -------------------------------------------------------------
let TOKEN = process.env.CF_API_TOKEN;
if (!TOKEN && process.env.CF_API_TOKEN_FILE) {
  TOKEN = (await readFile(process.env.CF_API_TOKEN_FILE, 'utf8')).trim();
}
if (!TOKEN) {
  console.error('ERROR: set CF_API_TOKEN or CF_API_TOKEN_FILE');
  process.exit(1);
}
const ACCOUNT_ID = process.env.CF_ACCOUNT_ID || 'ec5328ac4b28482ba8536375c176d4b9';
const BUCKET = process.env.R2_BUCKET || 'kennyandmorgan-photos';
const ORIGINALS_DIR = process.env.ORIGINALS_DIR || '/host/mnt/media1/Media/Pics/Wedding photos';
const CONCURRENCY = Number(process.env.UPLOAD_CONCURRENCY || 5);

const photos = JSON.parse(await readFile(new URL('../gallery/photos.json', import.meta.url), 'utf8'));
console.log(`Loaded ${photos.length} photos from photos.json`);
console.log(`Bucket: ${BUCKET} | Account: ${ACCOUNT_ID} | Concurrency: ${CONCURRENCY}`);

const headers = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'image/jpeg' };

// ---- helpers ------------------------------------------------------------
async function apiFetch(url, opts = {}, retries = 3) {
  try {
    const res = await fetch(url, opts);
    if (res.ok) return res;
    const text = await res.text();
    throw new Error(`${url.split('/').slice(-2).join('/')} -> HTTP ${res.status} ${text.slice(0, 200)}`);
  } catch (e) {
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 2000 * (4 - retries)));
      return apiFetch(url, opts, retries - 1);
    }
    throw e;
  }
}

async function listExistingKeys() {
  const existing = new Set();
  let cursor = null;
  do {
    const url = new URL(`${API}/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(BUCKET)}/objects`);
    url.searchParams.set('per_page', '1000');
    if (cursor) url.searchParams.set('cursor', cursor);
    const data = JSON.parse(await (await apiFetch(url, { headers })).text());
    if (!data.success) throw new Error('list objects failed: ' + JSON.stringify(data.errors));
    for (const item of data.result) existing.add(item.key);
    cursor = data.result_info?.cursor || null;
  } while (cursor);
  return existing;
}

async function uploadOne(photo) {
  const key = photo.r2Key || `originals/${photo.name}`;
  // Slashes must stay literal in the key path (per Cloudflare docs);
  // encodeURIComponent leaves the seq-id.jpg names untouched.
  const url = `${API}/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(BUCKET)}/objects/${key}`;
  const body = await readFile(join(ORIGINALS_DIR, photo.name));
  await apiFetch(url, { method: 'PUT', headers, body });
}

// ---- pre-flight: verify local originals ---------------------------------
const missingLocal = [];
const sizeMismatch = [];
for (const p of photos) {
  const localPath = join(ORIGINALS_DIR, p.name);
  try {
    const s = await stat(localPath);
    if (!s.isFile()) throw new Error('not a file');
    if (s.size !== p.bytes) sizeMismatch.push({ name: p.name, expected: p.bytes, actual: s.size });
  } catch {
    missingLocal.push(p.name);
  }
}
if (missingLocal.length || sizeMismatch.length) {
  console.warn(`WARN: ${missingLocal.length} missing local files, ${sizeMismatch.length} size mismatches (they will be skipped/flagged)`);
  for (const n of missingLocal.slice(0, 10)) console.warn('  missing:', n);
  for (const m of sizeMismatch.slice(0, 10)) console.warn('  size mismatch:', m.name, m.expected, 'vs', m.actual);
}

if (!await access(ORIGINALS_DIR).then(() => true, () => false)) {
  console.error(`ERROR: originals directory not found: ${ORIGINALS_DIR}`);
  process.exit(1);
}

// ---- list what is already in R2 ------------------------------------------
console.log('Listing existing objects in R2 ...');
const existing = await listExistingKeys();
console.log(`Found ${existing.size} existing objects in bucket`);

// ---- upload queue --------------------------------------------------------
const todo = photos.filter(p => {
  const key = p.r2Key || `originals/${p.name}`;
  if (existing.has(key)) return false;
  if (missingLocal.includes(p.name)) return false;
  return true;
});
console.log(`To upload: ${todo.length} (skipping ${photos.length - todo.length})`);

let idx = 0, uploaded = 0, skippedExisting = photos.length - todo.length - missingLocal.length,
    failed = 0, done = 0;
const failures = [];
const t0 = Date.now();

async function worker() {
  while (true) {
    const i = idx++;
    if (i >= todo.length) return;
    const photo = todo[i];
    try {
      await uploadOne(photo);
      uploaded++;
    } catch (e) {
      failed++;
      failures.push({ name: photo.name, error: e.message });
    }
    done++;
    if (done % 25 === 0 || done === todo.length) {
      const pct = Math.round((done / todo.length) * 100);
      const mins = ((Date.now() - t0) / 60000).toFixed(1);
      const mbps = done === 0 ? '0' : ((todo[i].bytes || 0) / 1024 / 1024).toFixed(1);
      console.log(`[${done}/${todo.length}] ${pct}% — ok=${uploaded} fail=${failed} (${mins} min elapsed)`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) || 1 }, () => worker()));

// ---- summary --------------------------------------------------------------
console.log('\n=== Upload summary ===');
console.log(`Uploaded:        ${uploaded}`);
console.log(`Skipped (exist): ${skippedExisting}`);
console.log(`Missing local:   ${missingLocal.length}`);
console.log(`Size mismatch:   ${sizeMismatch.length}`);
console.log(`Failed:          ${failed}`);
if (failures.length) {
  console.log('\nFailures:');
  for (const f of failures) console.log(`  ${f.name}: ${f.error}`);
}
console.log(`\nElapsed: ${((Date.now() - t0) / 60000).toFixed(1)} min`);
process.exit(failed > 0 ? 2 : 0);
