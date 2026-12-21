// Penyimpanan: satu dokumen JSON di Vercel Blob (akses private), ditulis dengan syarat ETag
// (ifMatch) supaya dua orang yang menyimpan bersamaan tidak saling menimpa. Kalau ETag berubah,
// perubahan dibaca ulang lalu diterapkan lagi di atas data terbaru.
// Di komputer lokal (pengujian) dipakai berkas JSON lewat LOCAL_STORE_FILE.
import { emptyState } from './ops.js';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// BBK_BLOB_PREFIX hanya untuk uji di komputer lokal terhadap Blob asli (berkas uji terpisah); di Vercel diabaikan.
const PRE = process.env.VERCEL || process.env.VERCEL_ENV ? '' : process.env.BBK_BLOB_PREFIX || '';
const PATH = PRE + 'state/data.json';
const SECRET_PATH = PRE + 'state/session-secret.txt';
// get() membalas ETag lemah (W/"…") kalau isinya dikompres (data > ±1 KB), padahal put({ ifMatch })
// hanya menerima ETag kuat: tanpa ini setiap simpanan gagal 'precondition' (terbukti di Blob asli, 17 Des 2026).
export const strongEtag = (e) => (typeof e === 'string' && e.startsWith('W/') ? e.slice(2) : e);

export class StoreError extends Error {}

function mode() {
  // BLOB_READ_WRITE_TOKEN (token) atau BLOB_STORE_ID (OIDC) — keduanya didukung @vercel/blob 2.9.
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return 'blob';
  if (process.env.LOCAL_STORE_FILE) return 'file';
  return null;
}
export function storeConfigured() { return mode() !== null; }
const NOT_CONNECTED = 'Penyimpanan belum terhubung. Hubungkan Vercel Blob (private) ke proyek ini.';

async function blobGetText(path) {
  const { get } = await import('@vercel/blob');
  const r = await get(path, { access: 'private', useCache: false });
  if (!r) return null;
  if (r.statusCode !== 200) throw new StoreError('Respons penyimpanan tidak terduga: ' + r.statusCode);
  return { text: await new Response(r.stream).text(), etag: strongEtag(r.blob.etag) };
}
async function blobRead() {
  const r = await blobGetText(PATH);
  if (!r) return { state: emptyState(), etag: null };
  return { state: JSON.parse(r.text), etag: r.etag };
}
let backupDay = null; // cadangan: satu kali per hari per instance (isi saat simpanan pertama hari itu)
async function blobWrite(state, etag) {
  const { put, BlobPreconditionFailedError } = await import('@vercel/blob');
  const body = JSON.stringify(state);
  const opts = { access: 'private', addRandomSuffix: false, contentType: 'application/json' };
  if (etag) { opts.ifMatch = etag; opts.allowOverwrite = true; } else { opts.allowOverwrite = false; }
  try {
    await put(PATH, body, opts);
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) throw Object.assign(e, { precondition: true });
    // Tulisan pertama: kalau dokumen ternyata sudah dibuat orang lain, ulangi dari data terbaru.
    if (!etag && (await blobGetText(PATH).catch(() => null))) throw Object.assign(e, { precondition: true });
    throw e;
  }
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  if (backupDay !== day) {
    // Cek dulu dengan head(): jangan mengandalkan galat "sudah ada" (SDK bisa mengulang galat tertentu lama).
    try {
      const { head, BlobNotFoundError } = await import('@vercel/blob');
      let ada = true;
      try { await head(`${PRE}backup/${day}.json`); } catch (e) { if (e instanceof BlobNotFoundError) ada = false; }
      if (!ada) await put(`${PRE}backup/${day}.json`, body, { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' });
    } catch (e) { /* cadangan gagal: simpanan utama tetap berhasil */ }
    backupDay = day;
  }
}

const etagOf = (s) => createHash('sha1').update(s).digest('hex');
async function fileRead() {
  try { const s = await readFile(process.env.LOCAL_STORE_FILE, 'utf8'); return { state: JSON.parse(s), etag: etagOf(s) }; }
  catch (e) { if (e.code === 'ENOENT') return { state: emptyState(), etag: null }; throw e; }
}
// Kunci dalam proses supaya cek-ETag + tulis atomik (meniru ifMatch milik Blob).
let fileLock = Promise.resolve();
async function fileWrite(state, etag) {
  const run = fileLock.then(async () => {
    const cur = await fileRead();
    if (cur.etag !== etag) { const err = new Error('precondition'); err.precondition = true; throw err; }
    await mkdir(dirname(process.env.LOCAL_STORE_FILE), { recursive: true });
    await writeFile(process.env.LOCAL_STORE_FILE, JSON.stringify(state));
  });
  fileLock = run.catch(() => {});
  return run;
}

export async function readState() {
  const m = mode(); if (!m) throw new StoreError(NOT_CONNECTED);
  return m === 'blob' ? blobRead() : fileRead();
}

// mutate(state) mengubah state di tempat; dilempar ulang kalau gagal validasi (tidak ada yang ditulis).
// Setiap tulisan diberi id; kalau tulisan dianggap gagal karena ETag tapi ternyata id kita sudah
// tersimpan (mis. SDK mengulang PUT setelah koneksi putus), perubahan tidak diterapkan dua kali.
export async function updateState(mutate) {
  const m = mode(); if (!m) throw new StoreError(NOT_CONNECTED);
  const writeId = randomBytes(8).toString('hex');
  const batas = Date.now() + 7000; // jangan melewati batas waktu fungsi; sisanya dilaporkan 'coba lagi'
  for (let attempt = 0; attempt < 10 && Date.now() < batas; attempt++) {
    const { state, etag } = await readState();
    // Tulisan kita ternyata sudah tersimpan (walau dibalas gagal), mungkin sudah disusul tulisan lain: jangan ulangi.
    if (state.writeId === writeId || (state.recentWrites || []).includes(writeId)) return state;
    mutate(state);
    state.writeId = writeId;
    state.recentWrites = [...(state.recentWrites || []), writeId].slice(-30);
    try {
      if (m === 'blob') await blobWrite(state, etag); else await fileWrite(state, etag);
      return state;
    } catch (e) {
      if (!e || !e.precondition) throw e;
      if (attempt < 9 && Date.now() < batas) await new Promise((r) => setTimeout(r, Math.random() * 150 * 2 ** Math.min(attempt, 3))); // jeda acak yang makin panjang
    }
  }
  throw new StoreError('Data sedang ramai diubah orang lain. Coba simpan lagi.');
}

// Rahasia penanda tangan cookie: 32 byte acak, dibuat sekali, disimpan private (tidak pernah dikirim).
export async function getSessionSecret() {
  const m = mode(); if (!m) throw new StoreError(NOT_CONNECTED);
  if (m === 'file') {
    const p = join(dirname(process.env.LOCAL_STORE_FILE), 'session-secret.txt');
    try { return (await readFile(p, 'utf8')).trim(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, randomBytes(32).toString('hex'), { flag: 'wx' }).catch(() => {});
    return (await readFile(p, 'utf8')).trim();
  }
  const cur = await blobGetText(SECRET_PATH);
  if (cur && cur.text.trim().length >= 64) return cur.text.trim();
  const { put } = await import('@vercel/blob');
  try {
    await put(SECRET_PATH, randomBytes(32).toString('hex'), { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'text/plain' });
  } catch (e) { /* dibuat bersamaan oleh instance lain: baca ulang di bawah */ }
  const again = await blobGetText(SECRET_PATH);
  if (!again || again.text.trim().length < 64) throw new StoreError('Gagal menyiapkan kunci sesi di penyimpanan.');
  return again.text.trim();
}
