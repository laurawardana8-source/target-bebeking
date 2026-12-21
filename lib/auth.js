// Login dua peran: owner (semua data) dan tim (tanpa data owner-only).
// Kata sandi diisi sendiri oleh owner di Environment Variables Vercel: OWNER_PASSWORD dan TEAM_PASSWORD
// (masing-masing minimal 12 karakter dan tidak boleh sama). Kalau syarat itu tidak terpenuhi,
// situs menolak semua login (gagal tertutup).
//
// Tanda tangan cookie memakai rahasia acak 32 byte yang dibuat server sekali dan disimpan di
// penyimpanan private (bukan turunan kata sandi), jadi anggota tim tidak bisa menebak kata sandi
// owner dari cookie miliknya sendiri. Kata sandi ikut dicampur ke kunci, sehingga mengganti kata
// sandi otomatis mengeluarkan semua orang.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { getSessionSecret } from './store.js';

const COOKIE = 'bbk_s';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 hari
export const MIN_PW = 12;

const sha = (s) => createHash('sha256').update(String(s)).digest();
const b64u = (buf) => Buffer.from(buf).toString('base64url');

let secretP = null;
function secret() {
  if (!secretP) secretP = getSessionSecret().catch((e) => { secretP = null; throw e; });
  return secretP;
}
async function key() {
  return createHmac('sha256', await secret()).update('bbk-v2|' + (process.env.OWNER_PASSWORD || '') + '|' + (process.env.TEAM_PASSWORD || '')).digest();
}

export function configured() {
  const o = process.env.OWNER_PASSWORD || '', t = process.env.TEAM_PASSWORD || '';
  const owner = o.length >= MIN_PW;
  const team = t.length >= MIN_PW && t !== o;
  let problem = '';
  if (!o) problem = 'OWNER_PASSWORD belum diisi.';
  else if (!owner) problem = `OWNER_PASSWORD terlalu pendek (minimal ${MIN_PW} karakter).`;
  else if (t && t === o) problem = 'TEAM_PASSWORD tidak boleh sama dengan OWNER_PASSWORD.';
  else if (t && !team) problem = `TEAM_PASSWORD terlalu pendek (minimal ${MIN_PW} karakter).`;
  return { owner, team, problem };
}

function safeEq(a, b) { return timingSafeEqual(sha(a), sha(b)); }

export function checkPassword(pw) {
  const c = configured(); if (!c.owner) return null;
  if (typeof pw !== 'string' || !pw || pw.length > 200) return null;
  const o = process.env.OWNER_PASSWORD, t = process.env.TEAM_PASSWORD || '';
  // Bandingkan keduanya selalu, supaya waktu respons tidak membocorkan peran.
  const isO = safeEq(pw, o); const isT = safeEq(pw, t) && c.team;
  if (isO) return 'owner'; if (isT) return 'tim'; return null;
}

export async function makeCookie(role, name) {
  const payload = b64u(JSON.stringify({ r: role, n: name, e: Math.floor(Date.now() / 1000) + MAX_AGE }));
  const sig = b64u(createHmac('sha256', await key()).update(payload).digest());
  return `${COOKIE}=${payload}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
}
export function clearCookie() { return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`; }

export async function readSession(request) {
  const c = configured(); if (!c.owner) return null;
  const raw = request.headers.get('cookie') || '';
  const m = raw.split(/;\s*/).find((x) => x.startsWith(COOKIE + '='));
  if (!m) return null;
  const [payload, sig] = m.slice(COOKIE.length + 1).split('.');
  if (!payload || !sig) return null;
  const expect = createHmac('sha256', await key()).update(payload).digest();
  let got; try { got = Buffer.from(sig, 'base64url'); } catch { return null; }
  if (got.length !== expect.length || !timingSafeEqual(got, expect)) return null;
  if (got.toString('base64url') !== sig) return null; // tolak penulisan tanda tangan yang tidak kanonik
  let p; try { p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
  if (!p || (p.r !== 'owner' && p.r !== 'tim') || typeof p.n !== 'string' || !(p.e > Date.now() / 1000)) return null;
  if (p.r === 'tim' && !c.team) return null;
  return { role: p.r, name: p.n };
}
