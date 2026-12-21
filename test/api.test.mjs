// Uji API end-to-end memakai handler asli + penyimpanan berkas sementara.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const dir = mkdtempSync(join(tmpdir(), 'bbk-'));
process.env.LOCAL_STORE_FILE = join(dir, 'data.json');
delete process.env.OWNER_PASSWORD; delete process.env.TEAM_PASSWORD; delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_STORE_ID; delete process.env.VERCEL;
process.env.BBK_TODAY = '2027-12-31'; // semua periode 2027 sudah dimulai

const login = await import('../api/login.js');
const data = await import('../api/data.js');
const { updateState, strongEtag } = await import('../lib/store.js');
const { applyOps } = await import('../lib/ops.js');
const { readFileSync, readdirSync } = await import('node:fs');
const full = (x = 10, extra = {}) => ({ dinein: x, takeaway: x, ojol: x, nasibox: x, katering: x, event: x, bazar: x, keagenan: x, ...extra });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const U = 'http://localhost/api/';
const H = (extra = {}) => ({ 'content-type': 'application/json', 'x-bbk': '1', ...extra });
const post = (mod, path, body, cookie, headers) => mod.POST(new Request(U + path, { method: 'POST', headers: headers || H(cookie ? { cookie } : {}), body: JSON.stringify(body) }));
const get = (cookie) => data.GET(new Request(U + 'data', { headers: cookie ? { cookie } : {} }));
const cookieOf = (r) => (r.headers.get('set-cookie') || '').split(';')[0];

// 1. Tanpa kata sandi: gagal tertutup
let r = await post(login, 'login', { nama: 'Uji', password: 'apa saja' });
ok(r.status === 503, 'login tanpa OWNER_PASSWORD ditolak');
r = await get(); ok(r.status === 401 && (await r.json()).configured.owner === false, 'data tanpa sesi 401 + configured');

const OWN = randomBytes(12).toString('hex'), TEAM = randomBytes(12).toString('hex');
// Kata sandi lemah / sama ditolak
process.env.OWNER_PASSWORD = 'pendek'; process.env.TEAM_PASSWORD = TEAM;
r = await post(login, 'login', { nama: 'Uji', password: 'pendek' }); ok(r.status === 503, 'sandi owner < 12 karakter: login ditolak');
process.env.OWNER_PASSWORD = TEAM; r = await get(); { const cf = (await r.json()).configured; ok(cf.team === false && /sama/.test(cf.problem), 'sandi tim = sandi owner: akun tim dimatikan + pesan'); }
process.env.OWNER_PASSWORD = OWN; process.env.TEAM_PASSWORD = TEAM;

// 2. Login
r = await post(login, 'login', { nama: 'Uji', password: 'salah' }); ok(r.status === 401, 'sandi salah 401');
r = await post(login, 'login', { nama: 'U', password: OWN }); ok(r.status === 400, 'nama terlalu pendek ditolak');
r = await post(login, 'login', { nama: 'Uji', password: OWN }, null, { 'content-type': 'application/json' }); ok(r.status === 403, 'tanpa header x-bbk ditolak');
r = await post(login, 'login', { nama: 'Ghiyats', password: OWN }); ok(r.status === 200, 'login owner'); const ck = cookieOf(r);
ok(/HttpOnly/.test(r.headers.get('set-cookie')) && /Secure/.test(r.headers.get('set-cookie')), 'cookie HttpOnly+Secure');
r = await post(login, 'login', { nama: 'Hilmi', password: TEAM }); ok(r.status === 200 && (await r.clone().json()).role === 'tim', 'login tim'); const ct = cookieOf(r);
{ const [nm, val] = ck.split('='); const [pl, sg] = val.split('.'); const mid = Math.floor(sg.length / 2); const bad = sg.slice(0, mid) + (sg[mid] === 'A' ? 'B' : 'A') + sg.slice(mid + 1);
  r = await get(`${nm}=${pl}.${bad}`); ok(r.status === 401, 'cookie dirusak ditolak');
  const last = sg[sg.length - 1]; const alt = 'AEIMQUYcgkosw048'.includes(last) ? String.fromCharCode(last.charCodeAt(0) + 1) : null;
  if (alt) { r = await get(`${nm}=${pl}.${sg.slice(0, -1)}${alt}`); ok(r.status === 401, 'tanda tangan tidak kanonik ditolak'); } }

// 3. Pemisahan data owner vs tim
r = await get(ct); let j = await r.json(); let txt = JSON.stringify(j);
ok(r.status === 200 && j.me.role === 'tim', 'GET tim');
ok(!j.plan.owner, 'tim tidak menerima plan.owner');
for (const secret of ['Buhuril', 'divGhiyats', 'proforma', 'Skenario dasar', '8600', 'Capex', 'Skema reward', 'gate1Dasar']) ok(!txt.includes(secret), 'tim tidak melihat: ' + secret);
ok(!j.plan.tasks.some((t) => /^[kc]\d$/.test(t.id)), 'tugas owner tidak dikirim ke tim');
ok(!j.plan.tasks.some((t) => /Brief/.test(t.sumber || '')), 'tim tidak melihat rujukan dokumen owner');
ok(!txt.includes('opexPct') && !txt.includes('pembagian') && !txt.includes('mode dasar'), 'tim tidak menerima rasio biaya ops / pembagian laba');
r = await get(ck); j = await r.json(); ok(j.plan.owner && j.plan.owner.proforma.laba[1] === 2400, 'owner menerima data owner');
ok(j.plan.tasks.filter((t) => t.ownerOnly).length === 14 && j.plan.owner.ui && j.plan.owner.ui.skenarioNama.length === 3, 'tugas owner ditandai ownerOnly + teks owner dari server');

// 4. Simpan & validasi
const save = async (ops, cookie) => { const x = await post(data, 'data', { ops }, cookie); return { status: x.status, j: await x.json() }; };
let s = await save([{ t: 'omset', seg: '1-1', v: full(10, { dinein: 200, takeaway: '50,5', ojol: 30, nasibox: 80 }) }], ct);
ok(s.status === 200 && s.j.state.omset['1-1'].v.takeaway === 50.5 && s.j.state.omset['1-1'].by === 'Hilmi', 'omset tersimpan + koma desimal + nama');
ok((await save([{ t: 'omset', seg: '99-1', v: full() }], ct)).status === 400, 'periode tak dikenal ditolak');
ok((await save([{ t: 'omset', seg: '2-1', v: full(10, { dinein: -5 }) }], ct)).status === 400, 'angka negatif ditolak');
ok((await save([{ t: 'omset', seg: '2-1', v: full(10, { dinein: '1.250,5' }) }], ct)).status === 400, 'format ribuan ambigu ditolak');
ok((await save([{ t: 'omset', seg: '2-1', v: full(10, { dinein: '1.420' }) }], ct)).status === 400, '"1.420" (titik ribuan) ditolak, tidak dibaca 1,42');
ok((await save([{ t: 'omset', seg: '2-1', v: full(10, { dinein: '12abc' }) }], ct)).status === 400, 'teks campur angka ditolak');
ok((await save([{ t: 'omset', seg: '2-1', v: { dinein: 100, takeaway: 20 } }], ct)).status === 400, 'omset sebagian kanal ditolak (semua 8 wajib)');
// Konflik: dua orang mengisi periode yang sama dari data lama
s = await save([{ t: 'omset', seg: '2-1', base: null, v: full(20) }], ct); ok(s.status === 200, 'isi periode baru dengan base kosong');
const at21 = s.j.state.omset['2-1'].at;
let c409 = await save([{ t: 'omset', seg: '2-1', base: null, v: full(30) }], ck); ok(c409.status === 409, 'simpan dari data lama → 409');
ok((await (await get(ck)).json()).state.omset['2-1'].v.dinein === 20, 'data pertama tidak tertimpa');
ok((await save([{ t: 'omset', seg: '2-1', base: at21, v: full(30) }], ck)).status === 200, 'simpan dengan base terbaru berhasil');
// Periode yang belum dimulai
process.env.BBK_TODAY = '2027-01-05';
ok((await save([{ t: 'omset', seg: '3-1', v: full() }], ct)).status === 400, 'periode belum dimulai ditolak');
process.env.BBK_TODAY = '2027-12-31';
ok((await save([{ t: 'kpi', week: 53, div: 'outlet', v: {} }], ct)).status === 400, 'minggu 53 ditolak');
ok((await save([{ t: 'kpi', week: 1, div: 'rnd', v: { tahap: 'x' } }], ct)).status === 400, 'opsi pilih tak dikenal ditolak');
s = await save([{ t: 'kpi', week: 1, div: 'sales', v: { aktivitas: { kunjungan: 7, sampel: 9, penawaran: 4 }, dp: 100 }, rencana: { apa: 'tambah sampel', siapa: 'Sales', selesai: '2027-01-15' }, prioritas: ['a', 'b', 'c'] }], ct);
ok(s.status === 200 && s.j.state.kpi['1|sales'].v.aktivitas.sampel === 9, 'KPI sales tersimpan');
ok((await save([{ t: 'kpi', week: 1, div: 'dapur', v: { bahan: 11 } }], ct)).status === 400, 'bahan siap > 10 hari di minggu 1 ditolak');
ok((await save([{ t: 'kpi', week: 1, div: 'dapur', v: { bahan: 10 } }], ct)).status === 200, 'bahan siap 10 hari di minggu 1 diterima');
ok((await save([{ t: 'kpi', week: 2, div: 'dapur', v: { bahan: 8 } }], ct)).status === 400, 'bahan siap > 7 hari di minggu 2 ditolak');
ok((await save([{ t: 'kpi', week: 1, div: 'dapur', base: null, v: { bahan: 9 } }], ck)).status === 409, 'laporan KPI dari data lama → 409');
ok((await save([{ t: 'fin', month: 1, v: { omset: 1500, hpp: 960, opex: 380, laba: 160 } }], ct)).status === 403, 'tim tidak boleh isi keuangan');
s = await save([{ t: 'fin', month: 1, v: { omset: 1500, hpp: 960, opex: 380, laba: 160 } }], ck); ok(s.status === 200, 'owner isi keuangan');
r = await get(ct); j = await r.json();
ok(!j.state.finance && Math.abs(j.state.financePct.months[1].hppPct - 64) < 1e-9 && j.state.financePct.ytd.labaPct === 10.7, 'tim hanya menerima persen keuangan');
ok(!JSON.stringify(j.state).includes('960'), 'rupiah HPP tidak bocor ke tim');
ok(!j.state.log.some((l) => l.t === 'fin'), 'log keuangan tidak terlihat tim');
ok((await save([{ t: 'task', id: 'k1', status: 'selesai' }], ct)).status === 403, 'tim tidak boleh ubah tugas owner');
ok((await save([{ t: 'task', id: 'prep2', status: 'jalan', catatan: 'format sudah 80%' }], ct)).status === 200, 'tim ubah tugas tim');
s = await save([{ t: 'task', id: 'prep2', status: 'selesai' }], ck);
ok(s.j.state.tasks.prep2.status === 'selesai' && s.j.state.tasks.prep2.catatan === 'format sudah 80%', 'ubah status saja tidak menghapus catatan orang lain');
ok(s.j.state.log[0].ringkas.includes('Jalan') || s.j.state.log[0].ringkas.includes('→'), 'riwayat mencatat status lama → baru');
ok((await save([{ t: 'cek', week: 1, div: 'owner', i: 0, done: true }], ct)).status === 403, 'tim tidak boleh mencentang checklist owner');
process.env.BBK_TODAY = '2027-01-05';
ok((await save([{ t: 'kpi', week: 2, div: 'dapur', v: { bahan: 5 } }], ct)).status === 400, 'laporan KPI minggu yang belum dimulai ditolak');
ok((await save([{ t: 'keputusan', week: 2, teks: 'x' }], ct)).status === 400, 'keputusan minggu yang belum dimulai ditolak');
process.env.BBK_TODAY = '2027-12-31';
{ const n0 = (await (await get(ck)).json()).state.log.length; await save([{ t: 'task', id: 'prep2', status: 'selesai' }], ck); ok((await (await get(ck)).json()).state.log.length === n0, 'simpan tanpa perubahan tidak mengisi riwayat'); }
s = await save([{ t: 'keputusan', week: 3, teks: 'Kunjungan B2B ditambah 2' }], ct); ok(s.status === 200 && s.j.state.keputusan[3].teks === 'Kunjungan B2B ditambah 2', 'keputusan minggu ini tersimpan');
ok((await save([{ t: 'taskAdd', judul: 'Rahasia owner', ownerOnly: true }], ct)).status === 403, 'tim tak boleh buat tugas owner-only');
s = await save([{ t: 'taskAdd', judul: 'Rahasia owner', ownerOnly: true }], ck); ok(s.status === 200, 'owner buat tugas owner-only');
r = await get(ct); j = await r.json(); ok(!JSON.stringify(j).includes('Rahasia owner'), 'tugas owner-only tak terlihat tim');
ok((await save([{ t: 'setting', key: 'batasCPL', value: 15 }], ct)).status === 403, 'tim tak boleh ubah pengaturan');
s = await save([{ t: 'setting', key: 'picSales', value: 'Rina' }], ck);
ok(s.j.plan.divisions.find((d) => d.id === 'sales').pic === 'Rina', 'PIC sales dari pengaturan');
ok((await save([{ t: 'gate', id: 'g1', keputusan: 'lanjut', catatan: 'x' }], ct)).status === 403, 'tim tak boleh memutuskan gate');
s = await save([{ t: 'gate', id: 'g1', keputusan: 'lanjut', catatan: 'CATATAN-RAHASIA-GATE' }], ck);
ok(s.status === 200 && s.j.state.gates.g1.catatan === 'CATATAN-RAHASIA-GATE', 'owner melihat catatan gate');
r = await get(ct); j = await r.json();
ok(j.state.gates.g1.keputusan === 'lanjut' && !JSON.stringify(j).includes('CATATAN-RAHASIA-GATE'), 'tim melihat keputusan gate tanpa catatannya');
s = await save([{ t: 'task', id: 'prep3', status: 'jalan' }], ct);
ok(!JSON.stringify(s.j).includes('CATATAN-RAHASIA-GATE'), 'respons simpan tim juga tanpa catatan gate');
// Atomik: satu op gagal → tidak ada yang tersimpan
const before = JSON.stringify((await (await get(ck)).json()).state.omset);
ok((await save([{ t: 'omset', seg: '2-1', v: { dinein: 10 } }, { t: 'omset', seg: 'xx', v: {} }], ck)).status === 400, 'batch dengan op salah ditolak');
ok(JSON.stringify((await (await get(ck)).json()).state.omset) === before, 'batch gagal tidak menyimpan apa pun');

// 5. Dua penyimpanan bersamaan tidak saling menimpa
const who = (name) => ({ name, role: 'tim', at: new Date().toISOString() });
await Promise.all(['3-1', '4-1', '5-2', '6-2', '7-2'].map((seg, i) => updateState((st) => applyOps(st, [{ t: 'omset', seg, v: full(100 + i) }], who('P' + i)))));
j = await (await get(ck)).json();
ok(['3-1', '4-1', '5-2', '6-2', '7-2'].every((sg) => j.state.omset[sg]), 'semua simpanan bersamaan tercatat');

// 6. Kunci sesi: ganti kata sandi → semua sesi lama keluar; kunci tidak diturunkan dari sandi saja
ok(readFileSync(join(dir, 'session-secret.txt'), 'utf8').trim().length >= 32, 'rahasia sesi acak tersimpan');
process.env.TEAM_PASSWORD = randomBytes(12).toString('hex');
ok((await get(ct)).status === 401 && (await get(ck)).status === 401, 'ganti sandi → sesi lama tidak berlaku');
process.env.TEAM_PASSWORD = TEAM;

// 6b. Batas percobaan login salah per IP
{ const hdr = H({ 'x-forwarded-for': '203.0.113.9' }); const tries = await Promise.all(Array.from({ length: 10 }, () => post(login, 'login', { nama: 'Uji', password: 'salah-salah-salah' }, null, hdr)));
  ok(tries.every((x) => x.status === 401), '10 percobaan salah → 401');
  r = await post(login, 'login', { nama: 'Uji', password: OWN }, null, hdr); ok(r.status === 429, 'percobaan ke-11 dari IP yang sama ditahan, walau sandinya benar');
  r = await post(login, 'login', { nama: 'Uji', password: OWN }, null, H({ 'x-forwarded-for': '203.0.113.10' })); ok(r.status === 200, 'IP lain tetap bisa masuk'); }

// 7. Berkas publik tidak memuat label/angka owner-only (siapa pun bisa membaca public/)
const pub = readdirSync(new URL('../public/', import.meta.url)).filter((f) => /\.(js|html|css)$/.test(f)).map((f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8')).join('\n');
for (const w of ['Dividen', 'Laba ditahan', 'Dibuka ke tim', 'Owner only', 'Skenario dasar', 'Buhuril', 'Ghiyats', 'Dasar (budget)', 'mode dasar', 'MODE DASAR', '1300', '1,3 M', '14 M', 'proformaCatatan: ', 'dividen 70', '0.8 * 0.7', 'gate1Dasar:']) ok(!pub.includes(w), 'public/ bersih dari: ' + w);

// ETag lemah dari get() Blob (isi dikompres) harus dijadikan kuat sebelum dipakai ifMatch (temuan 17 Des 2026)
ok(strongEtag('W/"abc"') === '"abc"' && strongEtag('"abc"') === '"abc"' && strongEtag(null) === null, 'ETag W/ diubah jadi ETag kuat');
rmSync(dir, { recursive: true, force: true });
console.log(`api.test: ${n} cek lolos`);
