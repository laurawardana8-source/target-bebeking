import { readSession, configured } from '../lib/auth.js';
import { readState, updateState, storeConfigured, StoreError } from '../lib/store.js';
import { planFor, stateFor } from '../lib/access.js';
import { applyOps, OpError } from '../lib/ops.js';
import { json, sameOriginPost, readJson } from '../lib/http.js';
import { todayWIB } from '../public/calc.js';

function payload(session, state) {
  return { me: { role: session.role, nama: session.name }, plan: planFor(session.role, state.settings || {}), state: stateFor(session.role, state), serverTime: new Date().toISOString() };
}

export async function GET(request) {
  const cfg = configured();
  if (!storeConfigured()) return json({ error: 'Penyimpanan data belum terhubung. Hubungkan Vercel Blob (private) ke proyek ini.' }, 503);
  let session; try { session = await readSession(request); } catch (e) { console.error('sesi', e); return json({ error: 'Gagal memeriksa sesi. Coba muat ulang.' }, 500); }
  if (!session) return json({ error: 'Perlu masuk', configured: { owner: cfg.owner, team: cfg.team, problem: cfg.problem } }, 401);
  try {
    const { state } = await readState();
    return json(payload(session, state));
  } catch (e) {
    console.error('GET data', e);
    return json({ error: e instanceof StoreError ? e.message : 'Gagal membaca data. Coba muat ulang.' }, 500);
  }
}

export async function POST(request) {
  if (!sameOriginPost(request)) return json({ error: 'Permintaan ditolak' }, 403);
  if (!storeConfigured()) return json({ error: 'Penyimpanan data belum terhubung.' }, 503);
  let session; try { session = await readSession(request); } catch (e) { console.error('sesi', e); return json({ error: 'Gagal memeriksa sesi. Coba lagi.' }, 500); }
  if (!session) return json({ error: 'Sesi berakhir, silakan masuk lagi.' }, 401);
  let body; try { body = await readJson(request); } catch (e) { return json({ error: e.message }, e.status || 400); }
  if (!body || typeof body !== 'object' || !Array.isArray(body.ops)) return json({ error: 'Format data salah' }, 400);
  try {
    const at = new Date().toISOString();
    // BBK_TODAY hanya untuk pengujian lokal; di Vercel selalu tanggal WIB hari ini.
    const today = process.env.BBK_TODAY && !process.env.VERCEL ? process.env.BBK_TODAY : todayWIB();
    const state = await updateState((s) => applyOps(s, body.ops, { name: session.name, role: session.role, at, today }));
    return json(payload(session, state));
  } catch (e) {
    if (e instanceof OpError) return json({ error: e.message }, e.status);
    console.error('POST data', e);
    return json({ error: e instanceof StoreError ? e.message : 'Gagal menyimpan. Data belum berubah, coba lagi.' }, 500);
  }
}
