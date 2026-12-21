import { checkPassword, makeCookie, configured } from '../lib/auth.js';
import { storeConfigured } from '../lib/store.js';
import { json, sameOriginPost, readJson } from '../lib/http.js';

// Batas percobaan salah per alamat IP (per instance server; lapis utama tetap aturan firewall Vercel).
const gagal = new Map(); const JENDELA = 15 * 60e3, MAKS = 10;
function ipOf(request) { return (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'lokal'; }

export async function POST(request) {
  if (!sameOriginPost(request)) return json({ error: 'Permintaan ditolak' }, 403);
  const cfg = configured();
  if (!cfg.owner) return json({ error: 'Kata sandi belum diatur dengan benar oleh owner: ' + cfg.problem }, 503);
  if (!storeConfigured()) return json({ error: 'Penyimpanan data belum terhubung.' }, 503);
  let body; try { body = await readJson(request, 2000); } catch (e) { return json({ error: e.message }, e.status || 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Format data salah' }, 400);
  const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
  if (nama.length < 2 || nama.length > 40) return json({ error: 'Isi nama Anda (2–40 huruf) supaya setiap perubahan tercatat atas nama siapa.' }, 400);
  const ip = ipOf(request); const now = Date.now(); const g = gagal.get(ip);
  if (g && now - g.t < JENDELA && g.n >= MAKS) return json({ error: 'Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.' }, 429);
  const role = checkPassword(body.password);
  if (!role) {
    const cur = g && now - g.t < JENDELA ? g : { n: 0, t: now }; cur.n++; gagal.set(ip, cur);
    if (gagal.size > 5000) gagal.clear();
    await new Promise((r) => setTimeout(r, 800)); return json({ error: 'Kata sandi salah.' }, 401);
  }
  gagal.delete(ip);
  try {
    return json({ ok: true, role, nama }, 200, { 'set-cookie': await makeCookie(role, nama) });
  } catch (e) {
    console.error('login', e);
    return json({ error: 'Gagal menyiapkan sesi. Coba lagi.' }, 500);
  }
}
