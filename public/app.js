// Kontrol Eksekusi Target 2027 — tampilan. Berkas ini publik (bisa dibaca siapa saja): semua angka
// rencana, ambang gate, dan semua teks owner-only datang dari server (/api/data) sesuai hak akses.
// Jangan menulis angka rahasia atau label owner di sini.
import * as C from './calc.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D = null; // { me, plan, state }
const UI = { asTeam: sessionStorage.getItem('bbk_asTeam') === '1', dirty: false, loadedAt: 0, skew: 0, month: null, weeks: {}, div: 'outlet', cekDiv: 'outlet', taskFilter: 'aktif', taskGrup: '', taskQ: '', editSeg: null, scQ: null, unlocked: new Set(), saveFrom: null, waEdit: (() => { try { const o = JSON.parse(sessionStorage.getItem('bbk_waEdit') || '{}'); return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => typeof v === 'string')); } catch { return {}; } })() };
// Ubahan teks WA disimpan di sessionStorage tab ini (bukan server) supaya tidak hilang kalau browser HP menutup tab saat WhatsApp terbuka.
function waStore() { try { if (Object.keys(UI.waEdit).length) sessionStorage.setItem('bbk_waEdit', JSON.stringify(UI.waEdit)); else sessionStorage.removeItem('bbk_waEdit'); } catch { /* penyimpanan penuh/diblokir: tetap jalan di memori */ } }
function waClear() { UI.waEdit = {}; try { sessionStorage.removeItem('bbk_waEdit'); } catch { /* abaikan */ } }
const P = () => D.plan; const S = () => D.state;
// realOwner = sesi owner. isOwner = owner yang TIDAK sedang memakai 'mode rapat' (tampilan seperti tim).
const realOwner = () => !!(D && D.me.role === 'owner'); const isOwner = () => realOwner() && !UI.asTeam;

// ----------------------------------------------------------------------------- util
function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = err ? 'err' : ''; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), err ? 6000 : 2600);
}
async function api(path, body) {
  const opt = { method: body ? 'POST' : 'GET', headers: { 'x-bbk': '1' }, credentials: 'same-origin', cache: 'no-store' };
  if (body) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r; try { r = await fetch(path, opt); } catch { return { ok: false, status: 0, data: { error: 'Tidak ada koneksi internet.' } }; }
  let data = null; try { data = await r.json(); } catch { /* bukan JSON */ }
  return { ok: r.ok, status: r.status, data };
}
async function save(ops, msg = 'Tersimpan') {
  // Tombol yang memang terkunci (isian tersimpan) tidak ikut diaktifkan lagi kalau simpanan gagal.
  const off = [...document.querySelectorAll('button[data-act]')].filter((b) => !b.disabled); off.forEach((b) => (b.disabled = true));
  const from = UI.saveFrom; UI.saveFrom = null;
  const box = from && from.isConnected ? from.closest('[data-lock], form[data-form]') : null;
  const frozen = box ? [...box.querySelectorAll(FIELDS)].filter((x) => !isLockedField(x)) : [];
  frozen.forEach((x) => (x.tagName === 'SELECT' || x.type === 'checkbox' ? (x.disabled = true) : (x.readOnly = true)));
  const r = await api('/api/data', { ops });
  if (r.ok) {
    // Isian lain yang sedang diedit (belum disimpan) tidak hilang karena halaman digambar ulang.
    const keep = snapshotEdits(box); keepOpen(keep);
    if (box && box.dataset.lock) UI.unlocked.delete(box.dataset.lock); // grup yang baru disimpan terkunci lagi
    setData(r.data); toast(msg); render(); restoreEdits(keep); return true;
  }
  off.forEach((b) => (b.disabled = false));
  frozen.forEach((x) => { if (x.isConnected) { x.disabled = false; x.readOnly = false; } });
  if (r.status === 401) { toast('Sesi berakhir, silakan masuk lagi.', true); D = null; renderLogin({ owner: true, team: true }); return false; }
  if (r.status === 409) { // orang lain baru saja menyimpan bagian yang sama: muat data terbaru TANPA membuang isian
    const snap = snapshotEdits(null); keepOpen(snap); // termasuk formulir yang baru pertama kali diisi lalu disimpan orang lain
    const g = await api('/api/data'); if (g.ok) { setData(g.data); render(); }
    const kept = restoreEdits(snap);
    toast(((r.data && r.data.error) || 'Data baru saja diubah orang lain.') + (kept ? ' Isian Anda masih ada di formulir.' : ''), true); return false;
  }
  toast((r.data && r.data.error) || 'Gagal menyimpan. Coba lagi.', true); return false;
}
// ----- Kunci isian: yang sudah tersimpan tampil terkunci (kolom & Simpan nonaktif) sampai tombol Edit diklik.
const isLocked = (key, saved) => !!saved && !UI.unlocked.has(key);
const lockAttr = (key, saved) => `data-lock="${esc(key)}"${isLocked(key, saved) ? ' data-locked="1"' : ''}`;
function editBtn(key, saved, hint = true) {
  if (!saved) return '';
  return isLocked(key, saved)
    ? `<button class="btn sm alt" type="button" data-act="unlock" data-v="${esc(key)}" data-hint="${hint ? 1 : 0}">Edit</button>${hint ? '<span class="tiny muted" data-lockhint>Tersimpan. Klik Edit untuk mengubah.</span>' : ''}`
    : `<button class="btn sm alt" type="button" data-act="relock" data-v="${esc(key)}" data-hint="${hint ? 1 : 0}">Batal edit</button>`;
}
const FIELDS = 'input, select, textarea';
// Teks & angka: readOnly (tetap bisa dibaca utuh, digulir, dan disalin). Pilihan: disabled. Tombol Simpan: nonaktif bertuliskan "✓ Tersimpan".
function lockFields(g, on) {
  g.querySelectorAll(FIELDS).forEach((x) => { if (x.tagName === 'SELECT' || x.type === 'checkbox' || x.type === 'radio') x.disabled = on; else x.readOnly = on; });
  g.querySelectorAll('[data-save]').forEach((b) => { if (!b.dataset.label) b.dataset.label = b.textContent; b.disabled = on; b.textContent = on ? '✓ Tersimpan' : b.dataset.label; });
  if (on) g.setAttribute('data-locked', '1'); else g.removeAttribute('data-locked');
}
const isLockedField = (x) => x.disabled || x.readOnly;
function applyLocks() { document.querySelectorAll('#app [data-locked="1"]').forEach((g) => lockFields(g, true)); }
const lockBox = (key) => document.querySelector(`#app [data-lock="${CSS.escape(key)}"]`);
// Pilihan bawaan dropdown = opsi bertanda selected, atau opsi pertama kalau tidak ada (perilaku browser).
const defIndex = (x) => Math.max(0, [...x.options].findIndex((o) => o.defaultSelected));
const changedEl = (x) => (x.type === 'checkbox' ? x.checked !== x.defaultChecked : x.tagName === 'SELECT' ? x.selectedIndex !== defIndex(x) : x.value !== x.defaultValue);
// Kolom isian (bukan saringan/pilihan minggu, bukan centang & status yang langsung tersimpan)
const isEntry = (x) => !x.closest('form[data-form="login"]') && x.dataset.in !== 'tq' && x.dataset.wa === undefined && !['week', 'tgrup', 'tstatus', 'cek'].includes(x.dataset.chg);
function fieldSel(x) {
  const own = x.name ? `[name="${CSS.escape(x.name)}"]` : ['set', 'fin', 'gdec', 'gnote', 'tpic', 'tnote'].filter((k) => x.dataset[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(x.dataset[k])}"]`).join('');
  if (!own) return null;
  const g = x.closest('[data-lock]'); const f = x.closest('form[data-form]');
  if (g) return `[data-lock="${CSS.escape(g.dataset.lock)}"] ${own}`;
  if (f) return `form[data-form="${f.dataset.form}"]${f.dataset.seg ? `[data-seg="${CSS.escape(f.dataset.seg)}"]` : ''} ${own}`;
  return own;
}
// Catat isian yang sudah diubah tapi belum disimpan (kecuali di dalam 'skip'), untuk dikembalikan setelah halaman digambar ulang.
function snapshotEdits(skip) {
  return [...document.querySelectorAll('#app ' + FIELDS.split(', ').join(', #app '))]
    .filter((x) => !isLockedField(x) && isEntry(x) && changedEl(x) && !(skip && skip.contains(x)))
    .map((x) => [fieldSel(x), x.type === 'checkbox' ? x.checked : x.value, x.closest('[data-lock]') ? x.closest('[data-lock]').dataset.lock : null]).filter((e) => e[0]);
}
// Grup yang sedang diedit tetap terbuka setelah halaman digambar ulang (walau sementara itu sudah tersimpan orang lain).
function keepOpen(snap) { for (const e of snap) if (e[2]) UI.unlocked.add(e[2]);
}
function restoreEdits(snap) {
  let n = 0;
  for (const [sel, val] of snap) {
    const x = document.querySelector('#app ' + sel); if (!x) continue;
    if (isLockedField(x)) continue; // kolom terkunci: jangan diisi ulang
    if (x.type === 'checkbox') x.checked = val; else x.value = val; n++;
  }
  if (n) { UI.dirty = true; refreshOmsetPreview(); refreshKpiBadges(); refreshUang(); }
  return n;
}
function recomputeDirty() { UI.dirty = [...document.querySelectorAll('#app ' + FIELDS.split(', ').join(', #app '))].some((x) => !isLockedField(x) && isEntry(x) && changedEl(x)); }
function parseNum(s) { // aturan sama dengan server: "25,5"/"25.5" boleh; pemisah ribuan ("1.420", "1.250,5") ditolak
  s = String(s ?? '').trim(); if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{1,3}(,\d{3}){2,}$/.test(s)) return NaN;
  if (!/^-?\d+([.,]\d+)?$/.test(s)) return NaN;
  return Number(s.replace(',', '.'));
}
// ----- Kolom uang: bertanda data-uang="jt" | "rb" (satuan simpannya), dengan hasil baca di bawahnya.
const CONTOH_UANG = { jt: '1 M, 400 jt, 675,5 jt, atau 1.000.000.000', rb: '105 rb atau 105.000' };
function salahUang(teks, r, dasar) { // kalimat lengkap untuk pesan merah
  if (r.salah === 'ambigu') return `"${teks.trim()}" bisa berarti dua hal. Tulis lebih jelas, mis. ${CONTOH_UANG[dasar]}.`;
  if (r.salah === 'koma') return `"${teks.trim()}" kurang jelas. Untuk miliar, desimalnya pakai koma, mis. 1,25 M.`;
  if (r.salah === 'kecil') return `"${teks.trim()}" terlalu kecil, periksa lagi angkanya.`;
  if (r.salah === 'besar') return `"${teks.trim()}" terlalu besar, periksa lagi angkanya.`;
  return `"${teks.trim()}" belum terbaca. Contoh yang bisa: ${CONTOH_UANG[dasar]}.`;
}
const PENDEK_UANG = { ambigu: { jt: 'Kurang jelas: tulis mis. 1 M / 400 jt', rb: 'Kurang jelas: tulis mis. 105 rb' }, koma: 'Pakai koma, mis. 1,25 M', besar: 'Terlalu besar', kecil: 'Terlalu kecil', format: 'Belum terbaca' };
const ATTR_UANG = 'autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"';
// Isi baris hasil baca di bawah kolom uang. Mengembalikan nilai (null = kosong, NaN = salah).
function tulisBaca(inp, p, minus = false) {
  const r = C.parseUang(inp.value, inp.dataset.uang); const p1 = r.salah && PENDEK_UANG[r.salah]; const salah = p1 ? p1[inp.dataset.uang] || p1 : r.n < 0 && !minus ? 'Tidak boleh minus' : '';
  if (p && inp.readOnly && r.salah) { p.textContent = ''; p.className = 'preview'; return NaN; } // terkunci: penjelasannya ada di peringatan
  if (p) { p.textContent = salah || (r.n === null ? '' : '= ' + C.bacaUang(r.n, inp.dataset.uang)); p.className = salah ? 'preview err' : 'preview'; }
  return salah ? NaN : r.n;
}
const barisBaca = (inp) => { const l = inp.closest('td, .row, label, div'); const p = inp.nextElementSibling; return p && p.matches('[data-baca]') ? p : l && l.parentElement.querySelector('[data-baca]'); };
function refreshUang(satu) { (satu ? [satu] : document.querySelectorAll('#app input[data-uang]')).forEach((x) => { if (x.dataset.in !== 'omsetprev') tulisBaca(x, barisBaca(x), x.dataset.minus === '1'); }); }
// Nilai angka di kotak isian ditulis dengan koma desimal (gaya Indonesia), mis. 23,6
const inVal = (x) => (x === undefined || x === null || x === '' ? '' : typeof x === 'number' ? String(x).replace('.', ',') : esc(x));
// Nilai uang di kolom isian. Nilai lama berdasar ribu yang ≥1.000 (mis. 3000 = Rp3 juta) ditulis dengan satuan, supaya tidak terbaca Rp3.000.
const inUang = (x, dasar) => (dasar === 'rb' && Number(x) >= 1000 ? inVal(Number(x) / 1000) + ' jt' : inVal(x));
const rupiahFull = (jt) => 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(jt * 1e6));
const fmtJt = C.fmtJt, fmtPct = C.fmtPct, fmtNum = C.fmtNum;
const jt1 = (x) => (x === null || x === undefined || !isFinite(x) ? '—' : C.fmtNum(x, 1));
function fmtDate(iso) { if (!iso) return '—'; const [y, m, d] = iso.split('-').map(Number); return `${d} ${C.MON3[m - 1]} ${y}`; }
function fmtTime(at) { if (!at) return ''; return new Date(at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIB'; }
function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
const ICON = { h: '✓', k: '!', m: '✕' };
function badge(st, text) {
  if (!st) return `<span class="badge b-n">${esc(text || 'Belum ada data')}</span>`;
  return `<span class="badge b-${st}"><span class="ic" aria-hidden="true">${ICON[st]}</span>${esc(text || C.STATUS_NAME[st])}</span>`;
}
function bar(frac, marker) {
  const w = Math.max(0, Math.min(1, frac || 0)) * 100;
  const m = marker !== undefined && marker !== null ? `<i style="left:calc(${Math.max(0, Math.min(1, marker)) * 100}% - 1px)" title="posisi seharusnya"></i>` : '';
  return `<div class="bar" role="img" aria-label="${fmtNum(w, 0)}%"><span style="width:${w}%"></span>${m}</div>`;
}

// ----------------------------------------------------------------------------- konteks waktu
function ctx() {
  // ?hariini=YYYY-MM-DD hanya berlaku di localhost (untuk pengujian); di situs asli selalu tanggal WIB hari ini.
  const ovr = location.hostname === 'localhost' ? new URLSearchParams(location.search).get('hariini') : null;
  const today = ovr && /^\d{4}-\d{2}-\d{2}$/.test(ovr) ? ovr : C.todayWIB(new Date(Date.now() + UI.skew)); const di = C.dayIndex(today); // UI.skew: pakai jam server, bukan jam HP
  const pre = di < 0, post = di > 364;
  const curWeek = pre ? null : post ? C.WEEKS[51] : C.weekOfDay(di);
  // Minggu laporan = minggu yang terakhir ditutup. Hari Minggu (hari terakhir minggu berjalan) laporan
  // diisi untuk minggu yang sedang ditutup itu (Panduan: PIC & Finance melapor hari Minggu).
  const reportWeek = pre ? 1 : post ? 52 : di === curWeek.b ? curWeek.n : Math.max(1, curWeek.n - 1);
  return { today, di, pre, post, curWeek, reportWeek };
}
function weekOpts(sel) {
  return C.WEEKS.map((w) => `<option value="${w.n}" ${w.n === sel ? 'selected' : ''}>Minggu ${w.n} · ${C.weekLabel(w)}</option>`).join('');
}
function weekPicker(sel, act) {
  return `<div class="weekpick"><button class="btn alt sm" data-act="${act}" data-v="${sel - 1}" ${sel <= 1 ? 'disabled' : ''} aria-label="Minggu sebelumnya">‹</button>
  <select data-chg="${act}" aria-label="Pilih minggu">${weekOpts(sel)}</select>
  <button class="btn alt sm" data-act="${act}" data-v="${sel + 1}" ${sel >= 52 ? 'disabled' : ''} aria-label="Minggu berikutnya">›</button></div>`;
}

// ----------------------------------------------------------------------------- hitungan
function ytd(ch = 'total') {
  const last = C.lastFilledDay(S());
  const a = C.actualRange(P(), S(), ch, 0, 364);
  const tgt = last >= 0 ? C.targetRange(P(), ch, 0, last) : 0;
  const holes = last >= 0 ? C.SEGMENTS.filter((s) => s.b <= last && !C.isSegFilled(S(), s.id)).length : 0;
  const annual = C.targetRange(P(), ch, 0, 364);
  const pct = tgt > 0 ? (a.actual / tgt) * 100 : null;
  return { actual: a.actual, target: tgt, last, holes, annual, pct, status: holes ? null : C.statusPct(pct) };
}
function monthProgress(m, ch = 'total') {
  const segs = C.SEGMENTS.filter((s) => s.m === m);
  let till = -1, actual = 0, holes = 0;
  for (const s of segs) { const v = C.segValue(S(), s.id, ch, P()); if (v === null) holes++; else { actual += v; till = s.b; } }
  const monthT = C.monthTarget(P(), m, ch);
  const tgt = till >= 0 ? C.targetRange(P(), ch, C.MONTH_START[m], till) : 0;
  const filledAll = holes === 0;
  const gap = segs.some((s, i) => !C.isSegFilled(S(), s.id) && segs.slice(i + 1).some((x) => C.isSegFilled(S(), x.id)));
  const pct = tgt > 0 ? (actual / tgt) * 100 : null;
  return { actual, tgt, till, monthT, filledAll, gap, pct, status: gap ? null : C.statusPct(pct) };
}
function weekActual(n, ch = 'total') {
  let s = 0; for (const seg of C.segmentsOfWeek(n)) { const v = C.segValue(S(), seg.id, ch, P()); if (v === null) return null; s += v; } return s;
}
function kpiEntry(w, div) { return S().kpi[`${w}|${div}`] || null; }
const kctx = (w) => { const wk = C.WEEKS[w - 1]; return { q: wk.q, plan: P(), settings: S().settings, days: wk.days, weekEnd: wk.b }; };
function kpiRows(d, w) {
  const e = kpiEntry(w, d.id);
  return d.kpi.map((k) => {
    if (k.aturan.jenis === 'omset') { const r = C.omsetStatusWeek(P(), S(), k.aturan.kanal, w); return { k, status: r.status, omset: r }; }
    const v = e && e.v ? e.v[k.id] : undefined;
    return { k, v, status: C.kpiStatus(k, v, kctx(w)) };
  });
}
// Catatan/PIC tugas dianggap tersimpan kalau pernah diisi lewat situs (bukan PIC bawaan dokumen)
const taskSaved = (t) => !!(t.upd && (t.upd.catatan || t.upd.pic));
function allTasks() {
  const base = P().tasks.map((t) => ({ ...t }));
  const custom = (S().customTasks || []).map((t) => ({ ...t, custom: true }));
  // Mode rapat: tugas owner-only tidak ditampilkan.
  return [...base, ...custom].filter((t) => isOwner() || !t.ownerOnly).map((t) => {
    const st = S().tasks[t.id];
    return { ...t, status: st ? st.status : 'belum', catatan: st ? st.catatan : '', picNow: st && st.pic ? st.pic : t.pic, upd: st || null };
  });
}
const TASK_ST = { belum: 'Belum mulai', jalan: 'Berjalan', selesai: 'Selesai', hambat: 'Terhambat' };
function taskBadge(t, today) {
  const late = t.status !== 'selesai' && t.due && t.due < today;
  return `${t.ownerOnly ? '<span class="badge b-owner" title="Hanya terlihat oleh owner">🔒 Owner</span> ' : ''}<span class="badge b-${t.status === 'selesai' ? 'ok' : t.status}">${esc(TASK_ST[t.status])}</span>${late ? ' <span class="badge b-lewat">Lewat tenggat</span>' : ''}`;
}
function escalations(w) {
  if (w < 2) return [];
  const out = [];
  for (const d of P().divisions) {
    const now = kpiRows(d, w), prev = kpiRows(d, w - 1);
    now.forEach((r, i) => { if (r.status === 'm' && prev[i].status === 'm') out.push({ d, k: r.k }); });
  }
  return out;
}
function redWithoutPlan(w) {
  const out = [];
  for (const d of P().divisions) {
    const rows = kpiRows(d, w); const e = kpiEntry(w, d.id);
    if (rows.some((r) => r.status === 'm') && !(e && e.rencana && e.rencana.apa)) out.push(d);
  }
  return out;
}

// ----------------------------------------------------------------------------- grafik kumulatif
function cumulativeChart() {
  const W = 920, H = 300, L = 56, R = 120, T = 18, B = 30; const pw = W - L - R, ph = H - T - B;
  const fin = P().gates[P().gates.length - 1].kumulatif; let tot = 0; for (const s of C.SEGMENTS) { const v = C.segValue(S(), s.id, 'total', P()); if (v !== null) tot += v; }
  const ymax = Math.max(fin, tot) * 1.05; const x = (d) => L + (d / 364) * pw; const y = (v) => T + ph - (v / ymax) * ph;
  let cum = 0; const tpts = [[x(0), y(0)]]; const tcum = [];
  for (const w of C.WEEKS) { cum += C.weekTarget(P(), w.n); tcum.push(cum); tpts.push([x(w.b), y(cum)]); }
  let acum = 0; const apts = [[x(0), y(0)]]; let lastA = null;
  for (const s of C.SEGMENTS) { const v = C.segValue(S(), s.id, 'total', P()); if (v === null) break; acum += v; apts.push([x(s.b), y(acum)]); lastA = { d: s.b, v: acum }; }
  const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  let g = '';
  for (let v = 0; v <= ymax; v += 5000) g += `<line x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? 'var(--grid)' : 'var(--axis)'}" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v ? v / 1000 + ' M' : '0'}</text>`;
  C.MON3.forEach((m, i) => { g += `<text x="${x(C.MONTH_START[i] + 14)}" y="${H - 10}" text-anchor="middle">${m}</text>`; });
  for (const gt of P().gates) { const gx = x(C.dayIndex(gt.tanggal)); g += `<line x1="${gx}" x2="${gx}" y1="${T}" y2="${T + ph}" stroke="var(--grid)" stroke-width="1"/><text x="${gx - 4}" y="${T + 10}" text-anchor="end">${esc(gt.nama)}</text>`; }
  g += `<path d="${path(tpts)}" fill="none" stroke="var(--ref)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  g += `<text class="lbl" x="${x(364) + 8}" y="${y(fin) + 4}">Target ${fmtJt(fin, { dM: 0 })}</text>`;
  if (apts.length > 1) {
    g += `<path d="${path(apts)}" fill="none" stroke="var(--series-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const e = apts[apts.length - 1]; g += `<circle cx="${e[0]}" cy="${e[1]}" r="4.5" fill="var(--series-1)" stroke="#fff" stroke-width="2"/>`;
    g += `<text class="lbl" x="${Math.min(e[0] + 8, W - 4)}" y="${e[1] - 8}">Aktual ${fmtJt(lastA.v)}</text>`;
  }
  g += `<line id="xh" x1="0" x2="0" y1="${T}" y2="${T + ph}" stroke="var(--ink3)" stroke-width="1" visibility="hidden"/>`;
  g += `<rect id="hit" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent"/>`;
  chartData = { L, pw, tcum };
  return `<div class="legend"><span><span class="k"></span>Omset aktual kumulatif</span><span><span class="k ref"></span>Target realistis kumulatif (${fmtJt(P().gates[P().gates.length - 1].kumulatif, { dM: 0 })})</span></div>
  <svg class="chart" id="cumchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik omset kumulatif 2027: aktual ${lastA ? fmtJt(lastA.v) : 'belum ada'} dibanding target">${g}</svg>
  <div class="tip" id="tip"></div>`;
}
let chartData = null;
function bindChart() {
  const svg = $('#cumchart'); if (!svg) return; const tip = $('#tip'); const xh = $('#xh');
  const show = (ev) => {
    const r = svg.getBoundingClientRect(); const sx = (ev.clientX - r.left) * (svg.viewBox.baseVal.width / r.width);
    const d = Math.round(((sx - chartData.L) / chartData.pw) * 364); if (d < 0 || d > 364) return hide();
    const w = C.weekOfDay(d); const tc = chartData.tcum[w.n - 1];
    let ac = 0, ok = true; for (const s of C.SEGMENTS) { if (s.b > w.b) break; const v = C.segValue(S(), s.id, 'total', P()); if (v === null) { ok = false; break; } ac += v; }
    xh.setAttribute('x1', chartData.L + (w.b / 364) * chartData.pw); xh.setAttribute('x2', chartData.L + (w.b / 364) * chartData.pw); xh.setAttribute('visibility', 'visible');
    tip.innerHTML = `<strong>Minggu ${w.n}</strong> · ${C.weekLabel(w)}<br>Target kumulatif: ${fmtJt(tc)}<br>Aktual kumulatif: ${ok ? fmtJt(ac) : 'belum lengkap'}${ok && tc ? '<br>' + fmtPct((ac / tc) * 100) + ' dari target' : ''}`;
    tip.style.display = 'block'; tip.style.left = Math.min(ev.clientX + 14, innerWidth - 200) + 'px'; tip.style.top = ev.clientY + 14 + 'px';
  };
  const hide = () => { tip.style.display = 'none'; xh.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('mousemove', show); svg.addEventListener('mouseleave', hide);
  svg.addEventListener('touchstart', (e) => show(e.touches[0]), { passive: true });
  svg.addEventListener('touchend', () => setTimeout(hide, 1500), { passive: true }); window.addEventListener('scroll', hide, { passive: true });
}

// ============================================================================= HALAMAN
const ROUTES = [
  ['ringkasan', 'Ringkasan'], ['omset', 'Omset & target'], ['kpi', 'Isi KPI mingguan'], ['scorecard', 'Scorecard'],
  ['checklist', 'Checklist'], ['program', 'Program & tugas'], ['gate', 'Gate kuartal'], ['kalender', 'Kalender 52 minggu'],
  ['laporan', 'Laporan WA'], ['panduan', 'Panduan'], ['owner', 'Owner', true], ['riwayat', 'Riwayat'], ['pengaturan', 'Pengaturan', true],
];
function route() { const r = (location.hash || '#/ringkasan').replace(/^#\/?/, '').split('?')[0]; return ROUTES.some((x) => x[0] === r && (!x[2] || isOwner())) ? r : 'ringkasan'; }

function render() {
  if (!D) return;
  const r = route();
  $('#nav').innerHTML = ROUTES.filter((x) => !x[2] || isOwner()).map(([id, name, own]) => `<a href="#/${id}" class="${id === r ? 'on' : ''} ${own ? 'owner' : ''}" ${id === r ? 'aria-current="page"' : ''}>${esc(name)}</a>`).join('');
  const rapat = realOwner() ? `<button data-act="asteam" title="Tampilkan situs seperti yang dilihat tim (untuk layar rapat)">${UI.asTeam ? 'Keluar mode rapat' : 'Mode rapat'}</button>` : '';
  $('#who').innerHTML = `<span>${esc(D.me.nama)}</span><span class="role">${realOwner() ? (UI.asTeam ? 'Owner · tampilan tim' : 'Owner') : 'Tim'}</span>${rapat}<button data-act="logout">Keluar</button>`;
  document.body.classList.toggle('rapat', UI.asTeam && realOwner());
  UI.dirty = false;
  const view = { ringkasan: vRingkasan, omset: vOmset, kpi: vKpi, scorecard: vScorecard, checklist: vChecklist, program: vProgram, gate: vGate, kalender: vKalender, laporan: vLaporan, panduan: vPanduan, owner: vOwner, riwayat: vRiwayat, pengaturan: vPengaturan }[r];
  $('#app').innerHTML = view();
  if (r === 'ringkasan') bindChart();
  if (r === 'kpi') refreshKpiBadges();
  if (r === 'omset' && UI.editSeg) refreshOmsetPreview();
  applyLocks(); fitWa(); refreshUang();
  if (UI.waFocus) { const t = r === 'laporan' && $('#' + UI.waFocus); UI.waFocus = null; if (t) setTimeout(() => { t.closest('.card').scrollIntoView({ block: 'start' }); const nav = $('.nav'); window.scrollBy(0, -((nav ? nav.getBoundingClientRect().bottom : 0) + 8)); }, 0); }
}

// ----------------------------------------------------------------------------- Ringkasan
function vRingkasan() {
  const c = ctx(); const t = ytd('total');
  const tasks = allTasks(); const done = tasks.filter((x) => x.status === 'selesai').length;
  const late = tasks.filter((x) => x.status !== 'selesai' && x.due && x.due < c.today);
  const soon = tasks.filter((x) => x.status !== 'selesai' && x.due && x.due >= c.today && daysBetween(c.today, x.due) <= 14);
  let h = `<h1>Ringkasan eksekusi 2027</h1>`;
  const sah = S().settings.angkaDisahkan;
  h += sah ? `<p class="tiny">Angka target disahkan owner ${fmtDate(sah)}.</p>` : `<div class="banner">Status angka target: <strong>usulan</strong> (Panduan hlm 1: final setelah disahkan owner; hlm 7: ambang KPI usulan, bisa disesuaikan di review bulanan Januari).${isOwner() ? ' Kalau sudah disahkan, isi tanggalnya di <a href="#/pengaturan">Pengaturan</a>.' : ''}</div>`;
  if (c.pre) {
    const left = daysBetween(c.today, '2027-01-01');
    const prep = tasks.filter((x) => x.grup === 'Persiapan sebelum minggu 1');
    h += `<p class="sub">Hari ini ${fmtDate(c.today)} · tahun kerja 2027 dimulai dalam <strong>${left} hari</strong>. Saat ini fase persiapan.</p>`;
    h += `<div class="banner">Semua status tugas awalnya <strong>"Belum mulai"</strong> karena belum ada yang melapor di sistem ini. Tolong PIC memperbarui statusnya di menu <a href="#/program">Program & tugas</a> — terutama yang tenggatnya sudah lewat.</div>`;
    h += `<div class="grid g4">
      ${tile('Target setahun', fmtJt(t.annual, { dM: 0 }), 'skenario realistis · harapan ' + fmtJt(C.targetRange(P(), 'total', 0, 364, 'harapan'), { dM: 0 }), true)}
      ${tile('Rata-rata per minggu', fmtJt(t.annual / 52, { d: 0 }), `Q1 ${fmtJt(C.weekTarget(P(), 2), { d: 0 })} → Q4 ${fmtJt(C.weekTarget(P(), 40), { d: 0 })}`)}
      ${tile('Target minggu 1', fmtJt(C.weekTarget(P(), 1), { d: 0 }), '1–10 Jan (10 hari)')}
      ${tile('Persiapan sebelum minggu 1', `${prep.filter((x) => x.status === 'selesai').length} / ${prep.length}`, 'butir selesai · tenggat akhir Des 2026 (butir 6: review minggu 1)')}
    </div>`;
  } else {
    const m = C.monthOfDay(Math.min(c.di, 364)); const mp = monthProgress(m);
    const cu = t.last >= 0 ? C.catchUp(P(), S(), 'total', C.weekOfDay(t.last).n) : null;
    const nextGate = P().gates.find((g) => g.tanggal >= c.today) || P().gates[3];
    h += `<p class="sub">Hari ini ${fmtDate(c.today)} · ${c.curWeek ? `minggu ${c.curWeek.n} (${C.weekLabel(c.curWeek)})` : ''} · data omset masuk s.d. ${t.last >= 0 ? C.labelDay(t.last) : '—'}</p>`;
    if (t.holes) h += `<div class="banner bad">Ada <strong>${t.holes} periode</strong> omset yang belum diisi di antara data yang sudah masuk. Persentase di bawah belum bisa dinilai sampai periode itu diisi di <a href="#/omset">Omset & target</a>.</div>`;
    h += `<div class="grid g4">
      ${tile('Omset 2027 sejauh ini', fmtJt(t.actual), `${fmtPct((t.actual / t.annual) * 100)} dari ${fmtJt(t.annual, { dM: 0 })} setahun`, true)}
      ${tile(`Capaian vs target s.d. ${t.last >= 0 ? C.labelDay(t.last) : '—'}`, fmtPct(t.pct), `target 1 Jan–${t.last >= 0 ? C.labelDay(t.last) : '—'}: ${fmtJt(t.target, { up: true })}`, false, badge(t.status))}
      ${tile('Bulan ' + C.MONTHS[m], fmtPct(mp.pct), `${fmtJt(mp.actual)} dari target s.d. ${mp.till >= 0 ? C.labelDay(mp.till) : '—'} ${fmtJt(mp.tgt, { up: true })} · sebulan ${fmtJt(mp.monthT, { up: true })}`, false, badge(mp.status))}
      ${tile(cu && cu.week ? `Target catch-up minggu ${cu.week}` : 'Target catch-up', cu && cu.value !== null ? fmtJt(cu.value, { up: true }) : '—', cu ? (cu.diAtasJalur ? 'omset bulan ini di atas jalur: target tetap target dasar' : `target dasar ${fmtJt(cu.base, { up: true })}`) : t.last >= 0 && C.weekOfDay(t.last).n >= 52 ? 'minggu terakhir tahun ini' : 'isi omset dulu')}
    </div>
    <div class="grid g2" style="margin-top:12px"><div class="card accent"><div class="tile-label">${esc(nextGate.nama)} · ${fmtDate(nextGate.tanggal)}</div>
      <div class="tile-value">${fmtJt(nextGate.kumulatif)}</div><div class="tile-note">omset kumulatif yang harus tercapai · ${Math.max(0, daysBetween(c.today, nextGate.tanggal))} hari lagi · <a href="#/gate">lihat syarat gate</a></div>
      <div style="margin-top:8px">${bar(t.actual / nextGate.kumulatif)}</div><div class="tiny">${fmtPct((t.actual / nextGate.kumulatif) * 100)} tercapai</div></div>
      <div class="card"><div class="tile-label">Program & tugas</div><div class="tile-value">${done} / ${tasks.length}</div><div class="tile-note">selesai · ${tasks.filter((x) => x.status === 'jalan').length} berjalan · ${late.length} lewat tenggat</div><div style="margin-top:8px">${bar(done / tasks.length)}</div></div></div>`;
  }
  h += `<h2>Omset kumulatif vs target</h2><div class="card">${cumulativeChart()}
    <details><summary>Lihat sebagai tabel per bulan</summary>${monthTable()}</details></div>`;
  h += `<h2>Per kanal</h2>${channelTable()}`;
  // KPI ★
  const w = c.reportWeek;
  h += `<h2>Angka utama divisi (★) · minggu ${w} (${C.weekLabel(C.WEEKS[w - 1])})</h2><p class="sub small">Minggu laporan terakhir. Minggu lain bisa dilihat di <a href="#/scorecard">Scorecard</a>.</p>${starTable(w)}`;
  // Perhatian
  const esk = escalations(w); const rw = redWithoutPlan(w);
  const missing = P().divisions.filter((d) => !kpiEntry(w, d.id));
  const segMissing = c.pre ? [] : C.SEGMENTS.filter((s) => s.week <= w && !C.isSegFilled(S(), s.id));
  h += `<h2>Perlu perhatian</h2><div class="grid g2">`;
  // Bulan yang sudah lewat dan ditutup merah → dibahas di review bulanan tgl 12 (Panduan hlm 12)
  if (!c.pre) { const closed = []; for (let mm = 0; mm < C.monthOfDay(Math.min(c.di, 364)) || (c.post && mm < 12); mm++) { const p = monthProgress(mm); if (p.filledAll && p.status === 'm') closed.push(`${C.MONTHS[mm]}: ${fmtPct((p.actual / p.monthT) * 100)} dari target bulan`); } if (closed.length) h += listCard('Bulan ditutup merah → dibahas di review bulanan tgl 12, rencana bulan berikutnya dikoreksi', closed.map(esc), ''); }
  h += listCard('Merah 2 minggu berturut-turut → rapat kecil dengan owner', esk.map((e) => `${esc(e.d.nama)}: ${esc(e.k.nama)}`), 'Tidak ada.');
  h += listCard('Merah tapi belum ada rencana perbaikan', rw.map((d) => `<a href="#/kpi" data-act="gokpi" data-div="${d.id}" data-w="${w}">${esc(d.nama)}</a>`), 'Tidak ada.', true);
  h += listCard(`Laporan KPI minggu ${w} belum masuk`, missing.map((d) => `<a href="#/kpi" data-act="gokpi" data-div="${d.id}" data-w="${w}">${esc(d.nama)}</a> · ${esc(d.pic)}`), 'Semua divisi sudah melapor.', true);
  if (!c.pre) h += listCard('Omset yang belum diisi (s.d. minggu laporan)', segMissing.slice(0, 12).map((s) => `Minggu ${s.week} · ${C.labelDay(s.a)}–${C.labelDay(s.b)}`).concat(segMissing.length > 12 ? [`…dan ${segMissing.length - 12} lagi`] : []), 'Lengkap.');
  h += listCard('Tugas lewat tenggat', late.slice(0, 12).map((x) => `${x.ownerOnly ? '🔒 ' : ''}${esc(x.judul)} <span class="tiny">· ${esc(x.picNow || 'PIC belum ditetapkan')} · ${fmtDate(x.due)}</span>`).concat(late.length > 12 ? [`<a href="#/program">…dan ${late.length - 12} lagi</a>`] : []), 'Tidak ada.', true);
  h += listCard('Jatuh tempo 14 hari ke depan', soon.map((x) => `${x.ownerOnly ? '🔒 ' : ''}${esc(x.judul)} <span class="tiny">· ${esc(x.picNow || 'PIC belum ditetapkan')} · ${fmtDate(x.due)}</span>`), 'Tidak ada.', true);
  h += `</div>`;
  return h;
}
function tile(label, value, note, dark = false, extra = '') {
  return `<div class="card ${dark ? 'dark' : ''}"><div class="tile-label">${esc(label)}</div><div class="tile-value">${value}</div><div class="tile-note">${note}</div>${extra ? `<div style="margin-top:6px">${extra}</div>` : ''}</div>`;
}
function listCard(title, items, empty, raw = false) {
  return `<div class="card"><h3>${esc(title)}</h3>${items.length ? `<ul class="list">${items.map((i) => `<li>${raw ? i : i}</li>`).join('')}</ul>` : `<p class="muted small">${esc(empty)}</p>`}</div>`;
}
function monthTable() {
  let h = `<div class="table-wrap"><table><thead><tr><th>Bulan</th><th class="num">Target</th><th class="num">Aktual</th><th class="num">Capaian vs target s.d. tgl data</th><th>Status</th></tr></thead><tbody>`;
  for (let m = 0; m < 12; m++) { const p = monthProgress(m); h += `<tr><td>${C.MONTHS[m]}</td><td class="num">${fmtJt(p.monthT, { up: true })}</td><td class="num">${p.till >= 0 ? fmtJt(p.actual) : '—'}</td><td class="num">${fmtPct(p.pct)}</td><td>${p.till >= 0 ? badge(p.status, p.gap ? 'Ada periode kosong' : undefined) : '—'}</td></tr>`; }
  return h + '</tbody></table></div>';
}
function channelTable() {
  let h = `<div class="table-wrap"><table><thead><tr><th>Kanal & PIC</th><th class="num">Target setahun</th><th class="num">Target s.d. tgl data</th><th class="num">Aktual</th><th class="num">Capaian</th><th>Status (kumulatif tahun)</th><th style="min-width:150px">Progres setahun</th></tr></thead><tbody>`;
  const rows = P().channels.map((c) => ({ c, t: ytd(c.id) }));
  for (const { c, t } of rows) {
    h += `<tr><td><strong>${esc(c.nama)}</strong>${c.sub ? ` <span class="tiny">(${esc(c.sub)})</span>` : ''}<div class="tiny">${esc(c.pic)}</div></td><td class="num">${fmtJt(t.annual, { up: true })}</td><td class="num">${fmtJt(t.target, { up: true })}</td><td class="num">${fmtJt(t.actual)}</td><td class="num">${fmtPct(t.pct)}</td><td>${t.last >= 0 ? badge(t.status) : badge(null)}</td><td>${bar(t.actual / t.annual, t.target / t.annual)}<div class="tiny">${fmtPct((t.actual / t.annual) * 100)} dari setahun</div></td></tr>`;
  }
  const nb = ytd('baru'), tt = ytd('total');
  h += `<tr class="total"><td>Subtotal kanal baru (selain resto)</td><td class="num">${fmtJt(nb.annual, { up: true })}</td><td class="num">${fmtJt(nb.target, { up: true })}</td><td class="num">${fmtJt(nb.actual)}</td><td class="num">${fmtPct(nb.pct)}</td><td>${nb.last >= 0 ? badge(nb.status) : badge(null)}</td><td>${bar(nb.actual / nb.annual, nb.target / nb.annual)}</td></tr>`;
  h += `<tr class="total"><td>Total omset</td><td class="num">${fmtJt(tt.annual, { up: true })}</td><td class="num">${fmtJt(tt.target, { up: true })}</td><td class="num">${fmtJt(tt.actual)}</td><td class="num">${fmtPct(tt.pct)}</td><td>${tt.last >= 0 ? badge(tt.status) : badge(null)}</td><td>${bar(tt.actual / tt.annual, tt.target / tt.annual)}</td></tr>`;
  return h + `</tbody></table></div><p class="tiny">Status di tabel ini dihitung dari kumulatif sejak 1 Januari. Status resmi Panduan (bulan berjalan) ada di Scorecard dan tile Bulan. Garis hitam di batang = posisi seharusnya (target s.d. data). Persen dibulatkan ke bawah dan target dalam miliar dibulatkan ke atas, supaya capaian tidak tampak lebih baik dari aslinya.</p>`;
}
// Target teks KPI "hari": mengikuti jumlah hari minggu itu (mg 1 = 10 hari, mg 52 = 5 hari)
function kTarget(k, w) { const d = C.WEEKS[w - 1].days; return k.aturan && k.aturan.jenis === 'hari' && d !== 7 ? `${d} dari ${d} hari` : k.target; }
function starTable(w) {
  let h = `<div class="table-wrap"><table><thead><tr><th>Divisi & PIC</th><th>Angka utama ★</th><th>Target</th><th class="num">Aktual</th><th>Status</th><th>Catatan / rencana perbaikan</th></tr></thead><tbody>`;
  for (const d of P().divisions) {
    const r = kpiRows(d, w)[0]; const e = kpiEntry(w, d.id);
    let akt = '—', tgt = esc(kTarget(r.k, w));
    if (r.omset) { akt = r.omset.incomplete ? 'omset belum lengkap' : `${fmtJt(r.omset.actual)} (${fmtPct(r.omset.pct)})`; tgt = `${fmtJt(r.omset.target, { up: true })} <span class="tiny">kumulatif ${C.MONTHS[r.omset.month]} s.d. mg ${w}</span>`; }
    else if (r.v !== undefined) akt = valText(r.k, r.v);
    const note = e ? [e.rencana && e.rencana.apa ? `Rencana: ${esc(e.rencana.apa)} · ${esc(e.rencana.siapa || '?')} · ${e.rencana.selesai ? fmtDate(e.rencana.selesai) : '?'}` : '', e.langkah ? `Langkah: ${esc(e.langkah)}` : '', e.berhasil ? `Berhasil: ${esc(e.berhasil)}` : '', e.kendala ? `Kendala: ${esc(e.kendala)}` : ''].filter(Boolean).join('<br>') : '<span class="tiny">laporan belum masuk</span>';
    h += `<tr class="click" data-act="gokpi" data-div="${d.id}" data-w="${w}"><td><strong>${esc(d.nama)}</strong><div class="tiny">${esc(d.pic)}</div></td><td>${esc(r.k.nama)}</td><td>${tgt}</td><td class="num">${akt}</td><td>${badge(r.status)}</td><td class="small">${note}</td></tr>`;
  }
  const tw = C.omsetStatusWeek(P(), S(), 'total', w);
  h += `<tr class="total"><td>Total omset</td><td>Semua kanal</td><td>${fmtJt(tw.target, { up: true })} <span class="tiny">kumulatif ${C.MONTHS[tw.month]}</span></td><td class="num">${tw.incomplete ? 'belum lengkap' : fmtJt(tw.actual)}</td><td>${badge(tw.status)}</td><td></td></tr>`;
  return h + `</tbody></table></div>`;
}
function valText(k, v, plain = false) { // plain = teks biasa (untuk WA); selain itu sudah di-escape untuk HTML
  const r = k.aturan; const e = plain ? (x) => String(x) : esc;
  if (r.jenis === 'pilih') { const o = r.opsi.find((x) => x[0] === v); return o ? e(o[1]) : '—'; }
  if (r.jenis === 'b2b3') return v ? `${fmtNum(v.kunjungan)} · ${fmtNum(v.sampel)} · ${fmtNum(v.penawaran)}` : '—';
  if (UANG_KPI[k.satuan]) return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(Number(v))} ${e(k.satuan)}`; // uang: tepat, supaya 104,95 rb tidak tampil 105
  return `${fmtNum(Number(v), Number.isInteger(Number(v)) ? 0 : 1)}${k.satuan ? ' ' + e(k.satuan) : ''}`;
}

// ----------------------------------------------------------------------------- Omset
function vOmset() {
  const c = ctx();
  if (UI.month === null) UI.month = c.pre ? 0 : C.monthOfDay(Math.min(c.di, 364));
  const m = UI.month; const segs = C.SEGMENTS.filter((s) => s.m === m); const mp = monthProgress(m);
  let h = `<h1>Omset & target</h1><p class="sub">Diisi Finance (Hilmi) tiap Minggu dari laporan kasir & daftar pesanan — <em>satu sumber angka</em>. Angka dalam <strong>juta rupiah</strong>. Minggu yang melewati pergantian bulan diisi dua bagian supaya kumulatif bulan tepat.</p>`;
  h += `<div class="chips" role="tablist">${C.MON3.map((n, i) => `<button class="${i === m ? 'on' : ''}" data-act="month" data-v="${i}">${n}</button>`).join('')}</div>`;
  h += `<div class="grid g4">${tile('Target ' + C.MONTHS[m], fmtJt(mp.monthT, { up: true }), 'skenario realistis')}${tile('Aktual masuk', mp.till >= 0 ? fmtJt(mp.actual) : '—', mp.till >= 0 ? 's.d. ' + C.labelDay(mp.till) : 'belum ada data')}${tile(mp.till >= 0 ? 'Capaian vs target s.d. ' + C.labelDay(mp.till) : 'Capaian', fmtPct(mp.pct), mp.till >= 0 ? 'target s.d. ' + C.labelDay(mp.till) + ' ' + fmtJt(mp.tgt, { up: true }) : '', false, mp.till >= 0 ? badge(mp.status) : '')}${tile('Sisa target bulan ini', fmtJt(Math.max(0, mp.monthT - mp.actual)), mp.till >= 0 ? `${C.monthDays(m) - (mp.till - C.MONTH_START[m] + 1)} hari tersisa` : '')}</div>`;
  // Tombol besar untuk periode minggu laporan yang belum diisi (Hilmi tidak perlu menggeser tabel di HP)
  if (!c.pre) { const todo = C.segmentsOfWeek(c.reportWeek).filter((x) => !C.isSegFilled(S(), x.id) && x.a <= c.di); if (todo.length) h += `<div class="row" style="margin:12px 0">${todo.map((x) => `<button class="btn" data-act="editseg" data-v="${x.id}" data-m="${x.m}">Isi omset minggu ${x.week} · ${C.labelDay(x.a)}–${C.labelDay(x.b)}</button>`).join('')}</div>`; }
  h += `<h2>Periode ${C.MONTHS[m]}</h2><div class="table-wrap"><table><thead><tr><th></th><th>Minggu</th><th>Tanggal</th><th class="num">Target</th>${P().channels.map((ch) => `<th class="num" style="white-space:normal">${esc(ch.nama.replace('Kerja sama ', '').replace('Stand ', ''))}</th>`).join('')}<th class="num">Total</th><th class="num">%</th><th>Diisi oleh</th></tr></thead><tbody>`;
  for (const s of segs) {
    const row = S().omset[s.id]; const tgt = C.targetRange(P(), 'total', s.a, s.b); const tot = C.segValue(S(), s.id, 'total', P());
    const isNow = c.curWeek && c.curWeek.n === s.week;
    const da = s.a - C.MONTH_START[s.m] + 1, db = s.b - C.MONTH_START[s.m] + 1;
    const future = !c.pre ? s.a > c.di : true;
    const btn = future && !row ? '<span class="tiny">belum mulai</span>' : `<button class="btn sm ${row ? 'alt' : ''}" data-act="editseg" data-v="${s.id}">${row ? 'Edit' : 'Isi'}</button>`;
    h += `<tr class="${isNow ? 'now' : ''}"><td>${btn}</td><td>${s.week}</td><td style="white-space:nowrap">${da === db ? da : da + '–' + db} ${C.MON3[s.m]} <span class="tiny">(${s.days} hr)</span></td><td class="num">${jt1(tgt)}</td>
      ${P().channels.map((ch) => `<td class="num">${row ? jt1(C.segValue(S(), s.id, ch.id, P())) : '—'}</td>`).join('')}
      <td class="num"><strong>${row ? jt1(tot) : '—'}</strong></td><td class="num">${row ? fmtPct((tot / tgt) * 100) : '—'}</td>
      <td class="tiny" style="white-space:nowrap" title="${row ? esc(fmtTime(row.at)) : ''}">${row ? esc(row.by) : ''}</td></tr>`;
  }
  h += `</tbody></table></div>`;
  const es = segs.find((s) => s.id === UI.editSeg);
  if (es) h += omsetForm(es, S().omset[es.id], c);
  // Catch-up
  const lastW = segs.filter((s) => C.isSegFilled(S(), s.id)).map((s) => s.week).pop();
  if (lastW && lastW < 52) {
    h += `<h2>Target minggu ${lastW + 1} (catch-up)</h2><p class="sub small">Rumus Panduan hlm 4: (target bulan − omset s.d. hari ini) ÷ sisa hari di bulan itu × 7. Hari yang sudah masuk bulan baru memakai target dasar. Kalau omset sudah di atas jalur, target tidak diturunkan di bawah target dasar (catch-up = target yang dinaikkan, Panduan hlm 13).</p><div class="table-wrap"><table><thead><tr><th>Kanal</th><th class="num">Target dasar</th><th class="num">Target catch-up</th><th class="num">Selisih</th></tr></thead><tbody>`;
    for (const ch of [...P().channels.map((x) => [x.id, x.nama]), ['total', 'Total']]) {
      const cu = C.catchUp(P(), S(), ch[0], lastW);
      h += `<tr class="${ch[0] === 'total' ? 'total' : ''}"><td>${esc(ch[1])}</td><td class="num">${fmtJt(cu.base, { up: true })}</td><td class="num">${cu.value === null ? esc(cu.reason) : fmtJt(cu.value, { up: true })}</td><td class="num">${cu.value === null ? '' : (cu.value - cu.base >= 0 ? '+' : '') + jt1(cu.value - cu.base) + ' jt'}</td></tr>`;
    }
    h += `</tbody></table></div>`;
  }
  // Ringkasan tahunan
  h += `<h2>Per bulan & kuartal</h2>${monthTable()}`;
  h += `<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Kuartal</th><th class="num">Target realistis</th><th class="num">Target harapan</th><th class="num">Aktual</th><th class="num">% dari target kuartal</th></tr></thead><tbody>`;
  const qNote = '<p class="tiny">Target realistis per kuartal = baris "Total per kuartal" Panduan hlm 3 (4,2 / 5,0 / 5,2 / 5,6 M). Target harapan per kuartal dihitung dari baris "Total per minggu (harapan)" × hari kuartal ÷ 7, karena dokumen hanya mencetak angka per minggu.</p>';
  for (let q = 0; q < 4; q++) { const a = C.actualRange(P(), S(), 'total', C.QUARTER_START[q], C.QUARTER_START[q] + C.QUARTER_DAYS[q] - 1); const t = C.quarterTarget(P(), q); h += `<tr><td>Q${q + 1}</td><td class="num">${fmtJt(t)}</td><td class="num">${fmtJt(C.quarterTarget(P(), q, 'total', 'harapan'))}</td><td class="num">${a.filled ? fmtJt(a.actual) : '—'}</td><td class="num">${a.filled ? fmtPct((a.actual / t) * 100) : '—'}</td></tr>`; }
  return h + `</tbody></table></div>${qNote}`;
}
function omsetForm(s, row, c) {
  const v = (row && row.v) || {};
  const open = !c.pre && s.b > c.di; // periode belum selesai (hari terakhir periode = hari tutup, boleh diisi)
  return `<form class="card accent" data-form="omset" data-seg="${s.id}" data-base="${esc(row ? row.at : '')}" data-open="${open ? '1' : ''}" style="margin:12px 0"><h3>Omset minggu ${s.week} · ${C.labelDay(s.a)}–${C.labelDay(s.b)} (juta rupiah)</h3>
  ${open ? `<div class="banner bad">Periode ini baru berakhir ${C.labelDay(s.b)}. Angka yang disimpan sekarang dianggap omset <strong>penuh</strong> periode ini dan dibandingkan dengan target ${s.days} hari. Sebaiknya diisi pada atau setelah hari terakhir periode.</div>` : ''}
  <p class="tiny">Isi semua kolom. Kanal yang memang tidak ada omset diisi 0, supaya kanal yang belum melapor tidak terhitung nol.</p>
  <div class="grid g4">${P().inputs.map((i) => `<label class="f"><span>${esc(i.nama)}</span><input class="num" data-uang="jt" name="${i.id}" value="${inVal(v[i.id])}" data-in="omsetprev" ${ATTR_UANG} placeholder="0"><div class="preview" data-prev="${i.id}"></div></label>`).join('')}</div>
  <label class="f"><span>Catatan (opsional)</span><input name="catatan" maxlength="500" value="${esc(row ? row.catatan : '')}"></label>
  <p class="small" id="omset-total"></p>
  <div class="row"><button class="btn" data-act="saveseg">Simpan</button><button class="btn alt" type="button" data-act="cancelseg">Batal</button>${row ? '<button class="btn alt" type="button" data-act="clearseg">Kosongkan periode ini</button>' : ''}</div>
  <p class="tiny">Boleh ditulis <strong>25,5</strong> (= juta), <strong>25,5 jt</strong>, atau <strong>25.500.000</strong>. Cek tulisan "= Rp…" di bawah kolom sebelum menyimpan.</p></form>`;
}
function refreshOmsetPreview() {
  const f = $('form[data-form=omset]'); if (!f) return; let tot = 0, bad = false;
  for (const i of P().inputs) {
    const n = tulisBaca(f.elements[i.id], f.querySelector(`[data-prev="${i.id}"]`)); if (Number.isNaN(n)) bad = true; else tot += n || 0;
  }
  const seg = C.SEGMENTS.find((s) => s.id === f.dataset.seg); const tgt = C.targetRange(P(), 'total', seg.a, seg.b);
  $('#omset-total').innerHTML = bad ? '<span class="preview err">Perbaiki angka yang merah dulu.</span>' : `Total: <strong>${fmtJt(tot)}</strong> (${rupiahFull(tot)}) · target periode ${fmtJt(tgt)} · ${fmtPct((tot / tgt) * 100)}`;
}

// ----------------------------------------------------------------------------- KPI
const UANG_KPI = { 'jt/hari': 'jt', rb: 'rb', 'rb/lead': 'rb' }; // satuan KPI yang berupa uang
const PETUNJUK_KPI = { 'jt/hari': 'Rupiah per hari. Boleh ditulis 22 jt atau 22.000.000.', rb: 'Boleh ditulis 105 rb atau 105.000.', 'rb/lead': 'Rupiah per lead. Boleh ditulis 15 rb atau 15.000.' };
function vKpi() {
  const c = ctx(); const w = UI.weeks.kpi || c.reportWeek; const d = P().divisions.find((x) => x.id === UI.div) || P().divisions[0];
  const e = kpiEntry(w, d.id); const q = C.WEEKS[w - 1].q;
  let h = `<h1>Isi KPI mingguan</h1><p class="sub">Laporan PIC tiap Minggu sebelum review Senin (Panduan hlm 6–7 & 12). ★ = angka utama divisi. Ambang hijau/kuning/merah ditulis di depan (usulan Panduan hlm 7, bisa disesuaikan di review bulanan Januari).</p>`;
  h += `<div class="spread">${weekPicker(w, 'week')}<span class="small muted">Kuartal ${q + 1} · ${esc((P().weekNotes[w - 1] || [])[1] || '')}</span></div>`;
  h += `<div class="chips">${P().divisions.map((x) => { const has = kpiEntry(w, x.id); return `<button class="${x.id === d.id ? 'on' : ''}" data-act="div" data-v="${x.id}">${esc(x.nama)}${has ? ' ✓' : ''}</button>`; }).join('')}</div>`;
  const lk = `kpi:${w}:${d.id}`;
  h += `<form class="card" data-form="kpi" data-w="${w}" data-div="${d.id}" data-base="${esc(e ? e.at : '')}" ${lockAttr(lk, !!e)}><div class="spread"><h3>${esc(d.nama)} · minggu ${w} (${C.weekLabel(C.WEEKS[w - 1])})</h3><span class="small muted">PIC: ${esc(d.pic)}</span></div>`;
  if (e) h += `<p class="tiny">Terakhir disimpan ${esc(e.by)} · ${fmtTime(e.at)}</p>`;
  for (const k of d.kpi) {
    const r = k.aturan; const v = e && e.v ? e.v[k.id] : undefined;
    let input = '', info = `<div class="small">${esc(kTarget(k, w))}</div>${k.ambang ? `<div class="tiny">Hijau · Kuning · Merah: ${esc(k.ambang)}</div>` : ''}<div class="tiny">Sumber: ${esc(k.sumber)}</div>`;
    if (r.jenis === 'omset') {
      const o = C.omsetStatusWeek(P(), S(), r.kanal, w);
      input = `<div class="small">${o.incomplete ? 'Menunggu Finance mengisi omset bulan ini di menu Omset; status belum bisa dihitung.' : `Kumulatif ${C.MONTHS[o.month]} s.d. minggu ini: <strong>${fmtJt(o.actual)}</strong> dari ${fmtJt(o.target)} (${fmtPct(o.pct)})`}</div><div class="tiny">Otomatis dari menu Omset & target.</div>`;
    } else if (r.jenis === 'pilih') {
      const awal = k.id === 'agen' && S().settings.agenAwal != null ? `<div class="tiny">Patokan awal Januari dari owner: ${fmtNum(S().settings.agenAwal)} agen aktif</div>` : '';
      input = awal + `<select name="${k.id}" data-chg="kpiprev"><option value="">— pilih —</option>${r.opsi.map((o) => `<option value="${o[0]}" ${v === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    } else if (r.jenis === 'b2b3') {
      const t = q === 0 ? P().b2b.q1 : P().b2b.q234; const vv = v || {};
      input = `<div class="grid g3">${[['kunjungan', 'Kunjungan', t.kunjungan], ['sampel', 'Sampel', t.sampel], ['penawaran', 'Penawaran', t.penawaran], ['followup', 'Follow-up ≤3 hari (%)', '100%'], ['closing', 'Klien baru closing', t.closing], ['repeat', 'Klien lama dihubungi ulang', t.repeat]].map(([f, n, tt]) => `<label class="f"><span>${n}</span><input class="num" inputmode="decimal" name="${k.id}.${f}" value="${inVal(vv[f])}" data-in="kpiprev"><span class="tiny">target ${tt}</span></label>`).join('')}</div>`;
      info = `<div class="small">${esc(k.target)}</div><div class="tiny">Status dari kunjungan · sampel · penawaran: ${esc(k.ambang)}</div><div class="tiny">Sumber: ${esc(k.sumber)}</div>`;
    } else {
      let extra = '';
      if (r.jenis === 'cpl') extra = S().settings.batasCPL ? `<span class="tiny">batas owner: ${C.bacaUang(Number(S().settings.batasCPL), 'rb')} per lead${Number(S().settings.batasCPL) >= 1000 ? ' — kemungkinan salah satuan, status belum dinilai sampai owner membetulkannya di Pengaturan' : ''}</span>` : `<span class="tiny">Batas belum ditetapkan owner — status belum bisa dinilai.</span>`;
      if (r.jenis === 'hpp') extra = `<span class="tiny">target Q${q + 1}: ≤${r.target[q]}%</span>`;
      if (r.mulaiSetelah && C.WEEKS[w - 1].b <= C.dayIndex(r.mulaiSetelah)) extra = `<span class="tiny">Belum dinilai: berlaku setelah ${fmtDate(r.mulaiSetelah)}.</span>`;
      const sat = r.jenis === 'hari' ? `hari dari ${C.WEEKS[w - 1].days}` : k.satuan || '';
      const ug = UANG_KPI[k.satuan];
      input = `<input class="num" ${ug ? `data-uang="${ug}" ${ATTR_UANG}` : 'inputmode="decimal"'} name="${k.id}" value="${ug ? inUang(v, ug) : inVal(v)}" data-in="kpiprev" placeholder="${esc(ug ? '' : sat)}">${ug ? `<div class="preview" data-baca></div><span class="tiny">${PETUNJUK_KPI[k.satuan]}</span> ` : sat ? `<span class="tiny">${esc(sat)}</span> ` : ''}${extra}`;
    }
    h += `<div class="kpi-row"><div><strong>${k.star ? '<span class="star" aria-label="angka utama">★</span> ' : ''}${esc(k.nama)}</strong></div><div>${info}</div><div>${input}</div><div data-badge="${k.id}">${badge(r.jenis === 'omset' ? C.omsetStatusWeek(P(), S(), r.kanal, w).status : null)}</div></div>`;
  }
  const rc = (e && e.rencana) || {}; const pr = (e && e.prioritas) || [];
  h += `<div class="grid g2" style="margin-top:12px"><label class="f"><span>Yang berhasil minggu ini</span><textarea name="berhasil" maxlength="500">${esc(e ? e.berhasil : '')}</textarea></label><label class="f"><span>Kendala & butuh bantuan dari</span><textarea name="kendala" maxlength="500">${esc(e ? e.kendala : '')}</textarea></label></div>
  <label class="f"><span>Kalau ada yang kuning: 1 langkah untuk mengejar minggu ini (Panduan hlm 12)</span><input name="langkah" maxlength="300" value="${esc(e ? e.langkah : '')}"></label>
  <fieldset class="card" id="rencana" style="margin:6px 0"><legend><strong>Rencana perbaikan</strong> <span class="tiny">(wajib kalau ada yang merah)</span></legend><div class="grid g3">
  <label class="f"><span>Apa yang diubah</span><input name="r_apa" maxlength="300" value="${esc(rc.apa)}"></label><label class="f"><span>Siapa</span><input name="r_siapa" maxlength="100" value="${esc(rc.siapa)}"></label><label class="f"><span>Selesai kapan</span><input type="date" name="r_selesai" value="${esc(rc.selesai)}"></label></div></fieldset>
  <div class="grid g3">${[0, 1, 2].map((i) => `<label class="f"><span>Prioritas minggu depan ${'abc'[i]}</span><input name="p${i}" maxlength="200" value="${esc(pr[i])}"></label>`).join('')}</div>
  <div class="row"><button class="btn" data-act="savekpi" data-save>Simpan laporan ${esc(d.nama)}</button>${editBtn(lk, !!e)}<button class="btn alt" type="button" data-act="golap" data-w="${w}" data-div="${d.id}">Kirim laporan ini ke WhatsApp</button></div></form>`;
  return h;
}
function readKpiForm(f) {
  const d = P().divisions.find((x) => x.id === f.dataset.div); const v = {}; const errs = [];
  for (const k of d.kpi) {
    const r = k.aturan; if (r.jenis === 'omset') continue;
    if (r.jenis === 'pilih') { const x = f.elements[k.id].value; if (x) v[k.id] = x; continue; }
    if (r.jenis === 'b2b3') { const o = {}; for (const fl of ['kunjungan', 'sampel', 'penawaran', 'followup', 'closing', 'repeat']) { const n = parseNum(f.elements[`${k.id}.${fl}`].value); if (n === null) continue; if (isNaN(n) || n < 0) errs.push(`${k.nama}: ${{ kunjungan: 'kunjungan', sampel: 'sampel', penawaran: 'penawaran', followup: 'follow-up', closing: 'closing', repeat: 'repeat order' }[fl]}`); else o[fl] = n; } if (Object.keys(o).length) v[k.id] = o; continue; }
    const ug = UANG_KPI[k.satuan]; let n;
    if (ug) { const t = f.elements[k.id].value; const r = C.parseUang(t, ug); if (r.salah) { errs.push(`${k.nama} ${salahUang(t, r, ug).replace(/\.$/, '')}`); continue; } if (r.n < 0) { errs.push(`${k.nama} tidak boleh minus`); continue; } n = r.n; } else n = parseNum(f.elements[k.id].value);
    if (n === null) continue;
    const maks = r.jenis === 'hari' ? C.WEEKS[Number(f.dataset.w) - 1].days : r.maks;
    if (isNaN(n) || n < 0 || (maks !== undefined && n > maks)) errs.push(k.nama + (maks !== undefined ? ` (maks ${maks})` : '')); else v[k.id] = n;
  }
  return { d, v, errs };
}
function refreshKpiBadges() {
  const f = $('form[data-form=kpi]'); if (!f) return; const { d, v } = readKpiForm(f); const w = Number(f.dataset.w);
  let anyRed = false, anyYellow = false;
  for (const k of d.kpi) {
    const st = k.aturan.jenis === 'omset' ? C.omsetStatusWeek(P(), S(), k.aturan.kanal, w).status : C.kpiStatus(k, v[k.id], kctx(w));
    if (st === 'm') anyRed = true; if (st === 'k') anyYellow = true;
    const el = f.querySelector(`[data-badge="${k.id}"]`); if (el) el.innerHTML = badge(st, st ? undefined : k.aturan.jenis === 'cpl' && v[k.id] !== undefined ? (S().settings.batasCPL ? 'Batas perlu dicek owner' : 'Batas belum ada') : undefined);
  }
  $('#rencana').style.borderColor = anyRed ? 'var(--crit)' : '';
  f.dataset.red = anyRed ? '1' : ''; f.dataset.yellow = anyYellow ? '1' : '';
}

// ----------------------------------------------------------------------------- Scorecard
function vScorecard() {
  const c = ctx(); const w = UI.weeks.scorecard || c.reportWeek;
  let h = `<h1>Scorecard mingguan</h1><p class="sub">Lembar rekap untuk review Senin (Panduan, lampiran). Klik baris untuk membuka laporan divisi.</p><div class="spread">${weekPicker(w, 'week')}</div>`;
  h += `<h2>Minggu ${w} · ${C.weekLabel(C.WEEKS[w - 1])}</h2>`;
  const wa = weekActual(w); let cumA = 0, okA = true; for (const s of C.SEGMENTS) { if (s.week > w) break; const v = C.segValue(S(), s.id, 'total', P()); if (v === null) { okA = false; break; } cumA += v; }
  h += `<div class="grid g4">${tile('Omset minggu ini', wa === null ? '—' : fmtJt(wa), 'target ' + fmtJt(C.weekTarget(P(), w)))}${tile('Kumulatif tahun', okA ? fmtJt(cumA) : 'belum lengkap', 'target s.d. minggu ini ' + fmtJt(C.targetRange(P(), 'total', 0, C.WEEKS[w - 1].b)))}</div>`;
  // Minggu yang melewati pergantian bulan: tampilkan juga penutupan bulan lama (mis. mg 13 = tutup Maret / Gate 1)
  const wk = C.WEEKS[w - 1]; const ma = C.monthOfDay(wk.a), mb = C.monthOfDay(wk.b);
  if (ma !== mb) { const p = monthProgress(ma); h += `<div class="banner">Minggu ini melewati pergantian bulan. Status di bawah memakai bulan ${C.MONTHS[mb]}. <strong>Penutupan ${C.MONTHS[ma]}:</strong> ${p.filledAll ? `${fmtJt(p.actual)} dari ${fmtJt(p.monthT, { up: true })} (${fmtPct((p.actual / p.monthT) * 100)}) ${badge(C.statusPct((p.actual / p.monthT) * 100))}` : 'omset bulan itu belum lengkap'}</div>`; }
  h += `<h3 style="margin-top:14px">Omset per kanal vs target (agenda 1)</h3>${channelWeekTable(w)}`;
  h += `<div style="margin-top:12px">${starTable(w)}</div>`;
  h += keputusanBox(w);
  // Matriks
  if (UI.scQ === null) UI.scQ = C.WEEKS[w - 1].q;
  const qs = UI.scQ; const weeks = C.WEEKS.filter((x) => x.q === qs);
  h += `<h2>Peta status ★ per minggu</h2><div class="chips">${[0, 1, 2, 3].map((q) => `<button class="${q === qs ? 'on' : ''}" data-act="scq" data-v="${q}">Q${q + 1}</button>`).join('')}</div>`;
  h += `<div class="table-wrap"><table class="mtx"><thead><tr><th>Divisi</th>${weeks.map((x) => `<th class="num">${x.n}</th>`).join('')}</tr></thead><tbody>`;
  const cell = (st, label) => `<span class="cell ${st || 'n'}" title="${esc(label)}">${st ? st.toUpperCase() : '·'}</span>`;
  for (const d of P().divisions) h += `<tr><td>${esc(d.nama)}</td>${weeks.map((x) => { const r = kpiRows(d, x.n)[0]; return `<td><a href="#/kpi" data-act="gokpi" data-div="${d.id}" data-w="${x.n}">${cell(r.status, `${d.nama} mg ${x.n}: ${r.status ? C.STATUS_NAME[r.status] : 'belum ada data'}`)}</a></td>`; }).join('')}</tr>`;
  h += `<tr><td><strong>Total omset</strong></td>${weeks.map((x) => { const r = C.omsetStatusWeek(P(), S(), 'total', x.n); return `<td>${cell(r.status, `Total mg ${x.n}`)}</td>`; }).join('')}</tr>`;
  return h + `</tbody></table></div><p class="tiny">H = hijau, K = kuning, M = merah, titik = belum ada data. Status omset dihitung dari kumulatif bulan berjalan.</p>`;
}

function channelWeekTable(w) {
  let h = `<div class="table-wrap"><table><thead><tr><th>Kanal & PIC</th><th class="num">Target minggu</th><th class="num">Aktual minggu</th><th class="num">%</th><th>Status bulan berjalan</th><th class="num">Catch-up mg ${w + 1 <= 52 ? w + 1 : '—'}</th></tr></thead><tbody>`;
  for (const [id, nama, pic] of [...P().channels.map((c) => [c.id, c.nama, c.pic]), ['total', 'Total', '']]) {
    const t = C.weekTarget(P(), w, id); const a = weekActual(w, id); const st = C.omsetStatusWeek(P(), S(), id, w); const cu = w < 52 ? C.catchUp(P(), S(), id, w) : null;
    h += `<tr class="${id === 'total' ? 'total' : ''}"><td>${esc(nama)}${pic ? `<div class="tiny">${esc(pic)}</div>` : ''}</td><td class="num">${fmtJt(t, { up: true })}</td><td class="num">${a === null ? '—' : fmtJt(a)}</td><td class="num">${a === null ? '—' : fmtPct((a / t) * 100)}</td><td>${st.incomplete ? badge(null, 'Belum lengkap') : badge(st.status) + ` <span class="tiny">${fmtPct(st.pct)}</span>`}</td><td class="num">${cu && cu.value !== null ? fmtJt(cu.value, { up: true }) : '—'}</td></tr>`;
  }
  return h + '</tbody></table></div>';
}
function keputusanBox(w) {
  const k = S().keputusan && S().keputusan[w];
  const pr = P().divisions.map((d) => { const e = kpiEntry(w, d.id); const p = e && e.prioritas ? e.prioritas.filter(Boolean) : []; return p.length ? `<li><strong>${esc(d.nama)}:</strong> ${p.map(esc).join(' · ')}</li>` : ''; }).join('');
  const grup = `Review mg ${w}`; const tugas = allTasks().filter((t) => t.grup === grup);
  return `<div class="grid g2" style="margin-top:12px"><div class="card"><h3>3 prioritas minggu depan per divisi (agenda 4)</h3>${pr ? `<ul class="list">${pr}</ul>` : '<p class="muted small">Belum ada; diisi PIC di laporan KPI.</p>'}</div>
    <form class="card" data-form="keputusan" data-w="${w}" data-base="${esc(k ? k.at : '')}" ${lockAttr('kep:' + w, !!(k && k.teks))}><h3>Keputusan minggu ini (agenda 5)</h3><textarea name="teks" maxlength="2000" rows="4" placeholder="Diisi Riyanti saat review Senin">${esc(k ? k.teks : '')}</textarea>${k ? `<p class="tiny">Terakhir: ${esc(k.by)} · ${fmtTime(k.at)}</p>` : ''}
    <div class="row"><button class="btn sm" data-act="kepsave" data-save>Simpan keputusan</button>${editBtn('kep:' + w, !!(k && k.teks), false)}<button class="btn sm alt" type="button" data-act="gotask" data-v="${esc(grup)}">Tambah tugas (apa · siapa · kapan)</button><button class="btn sm alt" type="button" data-act="notulen" data-v="${w}">Salin notulen</button><button class="btn sm alt" type="button" data-act="reload">Muat ulang data</button></div>
    ${tugas.length ? `<ul class="list small" style="margin-top:8px">${tugas.map((t) => `<li>${esc(t.judul)} · ${esc(t.picNow || '?')} · ${t.due ? fmtDate(t.due) : '?'} · ${esc(TASK_ST[t.status])}</li>`).join('')}</ul>` : ''}</form></div>`;
}

// ----------------------------------------------------------------------------- Checklist
function vChecklist() {
  const c = ctx(); const w = UI.weeks.checklist || (c.curWeek ? c.curWeek.n : 1);
  const lists = P().checklists; const ids = Object.keys(lists);
  const name = (id) => (P().divisions.find((d) => d.id === id) || {}).nama || P().checklistNames[id] || id;
  const div = ids.includes(UI.cekDiv) ? UI.cekDiv : ids[0];
  let h = `<h1>Checklist mingguan</h1><p class="sub">Rutinitas minimum tiap divisi, hari per hari (Panduan hlm 8–9). Centang yang sudah dikerjakan minggu ini. Centang langsung tersimpan saat diklik (tanpa tombol Simpan).</p><div class="spread">${weekPicker(w, 'week')}</div>`;
  h += `<div class="grid g3" style="margin:12px 0">`;
  for (const id of ids) { const done = Object.keys(S().cek[`${w}|${id}`] || {}).length; h += `<button class="card" style="text-align:left;cursor:pointer;${id === div ? 'border-color:var(--navy);box-shadow:0 0 0 1px var(--navy)' : ''}" data-act="cekdiv" data-v="${id}"><div class="spread"><strong>${esc(name(id))}</strong><span class="small">${done}/${lists[id].length}</span></div>${bar(done / lists[id].length)}</button>`; }
  h += `</div><div class="card"><h3>${esc(name(div))} · minggu ${w}</h3>`;
  const st = S().cek[`${w}|${div}`] || {};
  lists[div].forEach(([when, what], i) => {
    const x = st[i];
    h += `<label class="check"><input type="checkbox" data-chg="cek" data-w="${w}" data-div="${div}" data-i="${i}" ${x ? 'checked' : ''} ${div === 'owner' && !isOwner() ? 'disabled title="Hanya owner yang mencentang"' : ''}><span><span class="when">${esc(when)}</span>${esc(what)}${x ? `<br><span class="by">✓ ${esc(x.by)} · ${fmtTime(x.at)}</span>` : ''}</span></label>`;
  });
  return h + `</div>`;
}

// ----------------------------------------------------------------------------- Program & tugas
function vProgram() {
  const c = ctx(); const all = allTasks();
  const cnt = (f) => all.filter(f).length;
  const late = (t) => t.status !== 'selesai' && t.due && t.due < c.today;
  const F = { aktif: (t) => t.status !== 'selesai', semua: () => true, belum: (t) => t.status === 'belum', jalan: (t) => t.status === 'jalan', selesai: (t) => t.status === 'selesai', hambat: (t) => t.status === 'hambat', lewat: late };
  const names = { aktif: 'Belum selesai', semua: 'Semua', belum: 'Belum mulai', jalan: 'Berjalan', selesai: 'Selesai', hambat: 'Terhambat', lewat: 'Lewat tenggat' };
  let h = `<h1>Program & tugas</h1><p class="sub">Daftar induk program: apa yang sudah, sedang berjalan, dan belum. Disusun dari kalender 52 minggu, persiapan, R&D, dan review bulanan${isOwner() ? ', plus tugas khusus owner (🔒, hanya terlihat oleh owner)' : ''}. PIC kosong = belum disebut di dokumen; tetapkan di review Senin. PIC bertanda "(usulan)" = disimpulkan dari pembagian divisi, tidak tertulis di dokumen. Status tugas langsung tersimpan saat dipilih (tanpa tombol Simpan). Catatan/PIC yang sudah tersimpan terkunci; klik Edit untuk mengubah.</p>`;
  h += `<div class="grid g4">${tile('Selesai', `${cnt(F.selesai)} / ${all.length}`, fmtPct((cnt(F.selesai) / all.length) * 100, 0) + ' dari semua tugas', true)}${tile('Berjalan', cnt(F.jalan), 'sedang dikerjakan')}${tile('Belum mulai', cnt(F.belum), cnt(F.hambat) + ' terhambat')}${tile('Lewat tenggat', cnt(late), 'belum selesai padahal tenggat lewat', false, cnt(late) ? badge('m', 'Perlu dikejar') : badge('h', 'Aman'))}</div>`;
  const grups = [...new Set(all.map((t) => t.grup))];
  h += `<div class="chips" style="margin-top:14px">${Object.keys(F).map((k) => `<button class="${UI.taskFilter === k ? 'on' : ''}" data-act="tf" data-v="${k}">${names[k]} (${cnt(F[k])})</button>`).join('')}</div>
  <div class="row" style="margin-bottom:10px"><select data-chg="tgrup" style="max-width:280px" aria-label="Kelompok"><option value="">Semua kelompok</option>${grups.map((g) => `<option ${UI.taskGrup === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><input data-in="tq" placeholder="Cari tugas atau PIC…" value="${esc(UI.taskQ)}" style="max-width:260px" aria-label="Cari"></div>`;
  const q = UI.taskQ.toLowerCase();
  const list = all.filter(F[UI.taskFilter]).filter((t) => !UI.taskGrup || t.grup === UI.taskGrup).filter((t) => !q || (t.judul + ' ' + (t.picNow || '')).toLowerCase().includes(q));
  const byG = {}; for (const t of list) (byG[t.grup] = byG[t.grup] || []).push(t);
  if (!list.length) h += `<p class="muted">Tidak ada tugas untuk saringan ini.</p>`;
  for (const [g, ts] of Object.entries(byG)) {
    ts.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    h += `<div class="card" style="margin-bottom:12px"><h3>${esc(g)}</h3>`;
    for (const t of ts) {
      h += `<div class="task"><div><div>${esc(t.judul)}</div><div class="meta">PIC: ${esc(t.picNow || 'belum ditetapkan')} · Tenggat: ${t.due ? fmtDate(t.due) : 'tidak disebut'} · ${taskBadge(t, c.today)} · <span title="rujukan">${esc(isOwner() ? t.sumber || '' : String(t.sumber || '').replace(/;?\s*Brief[^;]*/g, '').trim())}</span></div>
        ${t.catatan ? `<div class="small" style="margin-top:4px">📝 ${esc(t.catatan)}</div>` : ''}
        <div class="tiny">${t.upd ? 'Diperbarui ' + esc(t.upd.by) + ' · ' + fmtTime(t.upd.at) : 'Belum pernah diperbarui'}</div>
        <details><summary class="small">Catatan / PIC</summary><div ${lockAttr('task:' + t.id, taskSaved(t))}><div class="grid g2"><label class="f"><span>PIC</span><input data-tpic="${t.id}" maxlength="80" value="${esc(t.picNow)}"></label><label class="f"><span>Catatan</span><input data-tnote="${t.id}" maxlength="500" value="${esc(t.catatan)}"></label></div><div class="row"><button class="btn sm" data-act="tasknote" data-v="${t.id}" data-save>Simpan catatan</button>${editBtn('task:' + t.id, taskSaved(t))}${t.custom && isOwner() ? ` <button class="btn sm alt" data-act="taskdel" data-v="${t.id}">Hapus tugas</button>` : ''}</div></div></details></div>
        <div><select data-chg="tstatus" data-v="${t.id}" aria-label="Status ${esc(t.judul)}">${Object.entries(TASK_ST).map(([k, n]) => `<option value="${k}" ${t.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>`;
    }
    h += `</div>`;
  }
  h += `<h2>Tambah tugas</h2><form class="card" data-form="taskadd"><div class="grid g4"><label class="f" style="grid-column:span 2"><span>Tugas</span><input name="judul" maxlength="200" required></label><label class="f"><span>PIC</span><input name="pic" maxlength="80"></label><label class="f"><span>Tenggat</span><input type="date" name="due"></label></div>
  <div class="row"><label class="f" style="margin:0"><span>Kelompok</span><input name="grup" maxlength="60" placeholder="Tugas tambahan" value="${esc(UI.newTaskGrup || '')}"></label>${isOwner() ? '<label class="small"><input type="checkbox" name="ownerOnly"> Hanya owner yang bisa melihat</label>' : ''}<button class="btn" data-act="taskadd">Tambah</button></div></form>`;
  return h;
}

// ----------------------------------------------------------------------------- Gate
function vGate() {
  const c = ctx(); const fp = S().financePct || { months: {}, ytd: {} };
  let h = `<h1>Gate kuartal: lanjut, percepat, atau rem</h1><p class="sub">Angka di setiap gate = omset kumulatif sejak 1 Januari 2027 (skenario realistis). Biaya tetap baru hanya ditambah setelah gate sebelumnya lolos.</p><div class="grid g2">`;
  const cumTo = (day) => C.actualRange(P(), S(), 'total', 0, day);
  for (const g of P().gates) {
    const gd = C.dayIndex(g.tanggal); const a = cumTo(gd); const passed = c.today > g.tanggal; const left = daysBetween(c.today, g.tanggal);
    // Ambang tiap syarat datang dari data server (P().gates[].syarat[].nilai), bukan ditulis di sini.
    // ok: true = tercapai; false = tidak tercapai (hanya setelah tanggal gate); null = berjalan / belum ada data.
    const judge = (met, final) => (met === null ? null : met ? true : final ? false : null);
    // Omset kumulatif hanya bisa bertambah: kalau sudah lewat ambang, tercapai walau periode berikutnya belum diisi.
    const cumMet = (r, nilai) => (r.actual >= nilai ? true : r.missing ? null : false);
    // Periode yang belum diisi padahal sudah berjalan (periode yang belum terjadi tidak dihitung)
    const lewatKosong = C.SEGMENTS.filter((x) => x.b <= gd && x.b < c.di && !C.isSegFilled(S(), x.id)).length;
    const kosongTxt = lewatKosong ? ` · ${lewatKosong} periode yang sudah selesai belum diisi` : '';
    const crit = [];
    for (const sy of g.syarat) {
      if (sy.ukur === 'kumulatif') crit.push([sy.teks, judge(cumMet(a, sy.nilai), passed), `${fmtJt(a.actual)} dari ${fmtJt(sy.nilai)}${kosongTxt}`]);
      if (sy.ukur === 'baru') {
        const nb = C.actualRange(P(), S(), 'baru', 0, gd);
        crit.push([sy.teks, judge(cumMet(nb, sy.nilai), passed), `${fmtJt(nb.actual)} dari ${fmtJt(sy.nilai)}`]);
        const ou = P().owner && P().owner.ui;
        if (isOwner() && ou) crit.push(['🔒 ' + ou.gate1Teks, judge(nb.missing ? null : nb.actual >= P().owner.gate1Dasar, passed), passed && !nb.missing ? (nb.actual >= P().owner.gate1Dasar ? ou.gate1Aman : ou.gate1Dasar) : 'dinilai di tanggal gate']);
      }
      if (sy.ukur === 'klienRepeat') { const kr = S().metrics.klienRepeat; crit.push([sy.teks, kr ? judge(kr.v >= sy.nilai, passed) : null, kr ? `${fmtNum(kr.v)} klien (diisi ${esc(kr.by)}, ${fmtDate(String(kr.at).slice(0, 10))})` : 'belum diisi']); }
      if (sy.ukur === 'wa') {
        // Kontak WA dari laporan Marketing, hanya minggu yang selesai sampai tanggal gate
        let wa = 0, n = 0, nAll = 0; for (const wk of C.WEEKS) { if (wk.b > gd) break; nAll++; const e = kpiEntry(wk.n, 'marketing'); if (e && e.v && e.v.wa !== undefined) { wa += Number(e.v.wa); n++; } }
        crit.push([sy.teks, n ? judge(wa >= sy.nilai ? true : n < nAll ? null : false, passed) : null, `${fmtNum(wa)} kontak dari laporan Marketing ${n} dari ${nAll} minggu (minggu 1–${nAll}, s.d. ${nAll ? C.labelDay(C.WEEKS[nAll - 1].b) : '—'}; 28–30 Jun masuk laporan minggu 26 dan tidak ikut dihitung)`]);
      }
      if (sy.ukur === 'hpp') {
        const ms = Object.keys(fp.months || {}).map(Number).filter((m) => m <= C.monthOfDay(gd) + 1 && fp.months[m].hppPct != null).sort((x, y) => x - y); const lm = ms.pop();
        // HPP dinilai dari bulan terakhir s.d. gate; sebelum tanggal gate statusnya "berjalan"
        // HPP bisa naik lagi, jadi baru dinilai di tanggal gate; sebelumnya "Berjalan" dengan posisi terakhir.
        const okNow = lm ? fp.months[lm].hppPct <= sy.nilai : null;
        crit.push([sy.teks, lm && passed ? okNow : null, lm ? `HPP resmi ${C.MONTHS[lm - 1]}: ${C.fmtPctUp(fp.months[lm].hppPct)}${passed ? '' : okNow ? ' (saat ini sudah di bawah batas)' : ' (saat ini masih di atas batas)'}` : 'belum ada laporan keuangan bulanan']);
      }
      if (sy.ukur === 'laba') { const y = fp.ytd || {}; const full = (y.bulanLaba || []).length === 12; crit.push([sy.teks, y.labaPct != null && full ? y.labaPct >= sy.nilai : null, y.labaPct != null ? `laba bersih ${fmtPct(y.labaPct)} dari ${(y.bulanLaba || []).length} bulan laporan${full ? '' : ' (dinilai setelah 12 bulan lengkap)'}` : 'belum ada laporan keuangan']); }
    }
    const dec = S().gates[g.id];
    const decName = { lanjut: 'Lanjut', percepat: 'Percepat', rem: 'Rem' };
    h += `<div class="card ${!passed && left <= 31 ? 'accent' : ''}"><div class="spread"><div class="tile-label">${esc(g.nama)} · ${fmtDate(g.tanggal)}</div><span class="small muted">${passed ? 'sudah lewat' : left === 0 ? 'hari ini' : left + ' hari lagi'}</span></div>
      <div class="tile-value">${fmtJt(g.kumulatif)}</div><div style="margin:6px 0">${bar(a.actual / g.kumulatif)}</div>
      <ul class="list">${crit.map(([s, ok, note]) => `<li>${ok === true ? badge('h', 'Tercapai') : ok === false ? badge('m', 'Tidak tercapai') : badge(null, passed ? 'Belum ada data' : 'Berjalan')} ${esc(s)}<div class="tiny">${note}</div></li>`).join('')}</ul>
      <p class="small"><strong>Keputusan:</strong> ${esc(g.keputusan)}</p>
      <p class="small">Keputusan owner: ${dec ? `<strong>${decName[dec.keputusan]}</strong> ${dec.catatan && isOwner() ? '· ' + esc(dec.catatan) : ''} <span class="tiny">(${esc(dec.by)}, ${fmtTime(dec.at)})</span>` : '<span class="muted">belum diputuskan</span>'}</p>
      ${isOwner() ? `<div class="row" ${lockAttr('gate:' + g.id, !!dec)}><select data-gdec="${g.id}" style="max-width:150px"><option value="">— keputusan —</option>${Object.entries(decName).map(([k, n]) => `<option value="${k}" ${dec && dec.keputusan === k ? 'selected' : ''}>${n}</option>`).join('')}</select><input data-gnote="${g.id}" placeholder="catatan (hanya terlihat owner)" maxlength="500" value="${esc(dec ? dec.catatan : '')}" style="max-width:240px"><button class="btn sm" data-act="gatesave" data-v="${g.id}" data-save>Simpan</button>${editBtn('gate:' + g.id, !!dec, false)}</div>` : ''}</div>`;
  }
  h += `</div><h2>Penanda pendukung gate</h2><div class="grid g2">`;
  const uk = S().metrics.ujiKapasitas;
  h += `<form class="card" data-form="uji" ${lockAttr('uji', !!uk)}><h3>Uji kapasitas dapur 400 box/hari</h3><p class="small">Wajib lolos 28 Feb 2027 (Panduan mg 8). PIC: ${esc((allTasks().find((t) => t.id === 'm08') || {}).picNow || 'belum ditetapkan')}.</p>
    <p>${uk ? badge(uk.v === 'lolos' ? 'h' : 'm', uk.v === 'lolos' ? 'Lolos' : 'Gagal') + ` <span class="tiny">${uk.tanggal ? fmtDate(uk.tanggal) : ''} · ${esc(uk.by)}</span>${uk.catatan ? `<br><span class="small">${esc(uk.catatan)}</span>` : ''}` : badge(null, 'Belum diuji')}</p>
    <div class="grid g3"><label class="f"><span>Hasil</span><select name="v"><option value="">— belum —</option><option value="lolos" ${uk && uk.v === 'lolos' ? 'selected' : ''}>Lolos</option><option value="gagal" ${uk && uk.v === 'gagal' ? 'selected' : ''}>Gagal</option></select></label><label class="f"><span>Tanggal uji</span><input type="date" name="tanggal" value="${esc(uk ? uk.tanggal : '')}"></label><label class="f"><span>Catatan</span><input name="catatan" maxlength="300" value="${esc(uk ? uk.catatan : '')}"></label></div><div class="row"><button class="btn sm" data-act="ujisave" data-save>Simpan</button>${editBtn('uji', !!uk)}</div></form>`;
  const kr = S().metrics.klienRepeat;
  h += `<form class="card" data-form="krepeat" ${lockAttr('kr', !!kr)}><h3>Klien B2B yang sudah repeat order (kumulatif)</h3><p class="small">Syarat Gate 2: 25 klien per 30 Jun. Diisi PIC Sales B2B dari daftar pesanan.</p>
    <div class="row"><input class="num" name="v" inputmode="numeric" value="${kr ? inVal(kr.v) : ''}" style="max-width:120px" aria-label="Jumlah klien repeat"><button class="btn sm" data-act="krsave" data-save>Simpan</button>${editBtn('kr', !!kr, false)}</div>${kr ? `<p class="tiny">Terakhir: ${esc(kr.by)} · ${fmtTime(kr.at)}</p>` : ''}</form></div>`;
  return h;
}

// ----------------------------------------------------------------------------- Kalender
function vKalender() {
  const c = ctx();
  let h = `<h1>Kalender 52 minggu 2027</h1><p class="sub">Target per minggu (realistis) dan kumulatif sejak 1 Januari, dengan momen & fokus tiap minggu. Tanggal libur dari SKB 3 Menteri 2027; awal Ramadan menunggu penetapan Kemenag. Baris oranye = akhir kuartal (gate).</p>`;
  h += `<div class="table-wrap"><table><thead><tr><th>Mg</th><th>Tanggal</th><th>Momen & fokus minggu ini</th><th class="num">Target</th><th class="num">Kumulatif target</th><th class="num">Aktual</th><th class="num">Kumulatif aktual</th><th>Status bulan berjalan</th></tr></thead><tbody>`;
  let cumT = 0, cumA = 0, okA = true;
  for (const w of C.WEEKS) {
    if (w.n === 1 || C.WEEKS[w.n - 2].q !== w.q) h += `<tr class="total"><td colspan="8">Kuartal ${w.q + 1} · target ${fmtJt(C.quarterTarget(P(), w.q))} · rata-rata ${fmtJt(C.quarterTarget(P(), w.q) / C.QUARTER_DAYS[w.q] * 7, { d: 0 })} per minggu</td></tr>`;
    const t = C.weekTarget(P(), w.n); cumT += t; const a = weekActual(w.n); if (a === null) okA = false; else cumA += a;
    const st = C.omsetStatusWeek(P(), S(), 'total', w.n);
    const gate = [13, 26, 39, 52].includes(w.n); const now = c.curWeek && c.curWeek.n === w.n;
    h += `<tr class="${gate ? 'gate' : ''} ${now ? 'now' : ''}"><td>${w.n}</td><td style="white-space:nowrap">${C.weekLabel(w)}${w.days !== 7 ? ` <span class="tiny">(${w.days} hari)</span>` : ''}</td><td class="small">${esc(P().weekNotes[w.n - 1][1])}</td><td class="num">${fmtNum(t, 0)} jt</td><td class="num">${fmtNum(cumT / 1000, 2)} M</td><td class="num">${a === null ? '—' : jt1(a) + ' jt'}</td><td class="num">${okA && a !== null ? fmtNum(cumA / 1000, 2) + ' M' : '—'}</td><td>${st.incomplete ? '' : badge(st.status)}</td></tr>`;
  }
  return h + `</tbody></table></div><p class="small" style="margin-top:10px">${esc(P().panduan.liburPanjang)}</p>`;
}

// ----------------------------------------------------------------------------- Laporan WA
const ISI = '[isi]'; // penanda bagian templat yang harus diisi sendiri sebelum dikirim
const countIsi = (t) => t.split(ISI).length - 1;
function waInfo(cur, edited) {
  const n = countIsi(cur);
  return (n ? `Masih ada <strong>${n}</strong> bagian ${ISI} yang perlu diganti.` : 'Semua bagian sudah terisi. Siap dikirim.') + (edited ? ' Teks sudah Anda ubah: data yang disimpan sesudahnya tidak ikut masuk (klik <em>Kembalikan teks awal</em> untuk menyusun ulang).' : '');
}
// Kotak teks laporan yang bisa diedit + tombol kirim ke WhatsApp. Ubahan disimpan sementara di memori (UI.waEdit)
// supaya tidak hilang saat halaman digambar ulang (mis. kembali dari aplikasi WhatsApp); tidak dikirim ke server.
// Tinggi kotak teks WA mengikuti isinya (tanpa gulir di dalam kotak), termasuk baris yang terlipat di layar HP.
function fitWa(ta) { const y = window.scrollY; (ta ? [ta] : document.querySelectorAll('#app textarea.wa')).forEach((x) => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px'; }); if (window.scrollY !== y) window.scrollTo(0, y); }
window.addEventListener('resize', () => fitWa());
// Tautan resmi WhatsApp tanpa nomor: pengguna memilih sendiri grup/kontak tujuan di aplikasinya.
function waHref(txt) { try { return 'https://wa.me/?text=' + encodeURIComponent(txt.trim()); } catch { return null; } }
function waBox(id, key, txt, label) {
  const ed = UI.waEdit[key]; const cur = ed !== undefined ? ed : txt; const href = waHref(cur) || 'https://wa.me/';
  return `<textarea class="wa" id="${id}" data-wa="${esc(key)}" data-orig="${esc(txt)}" rows="${cur.split('\n').length + 1}" spellcheck="false" aria-label="Teks laporan ${esc(label)}, bisa diedit sebelum dikirim">${esc(cur)}</textarea>
<p class="tiny muted wa-info" data-wainfo aria-live="polite">${waInfo(cur, ed !== undefined && ed !== txt)}</p>
<div class="row wa-act"><a class="btn sm wa-send" data-act="wasend" data-v="${id}" href="${esc(href)}" target="_blank" rel="noopener" title="Membuka WhatsApp di perangkat ini">Kirim ke WhatsApp</a><button class="btn sm alt" type="button" data-act="wanext" data-v="${id}">Isian berikutnya</button><button class="btn sm alt" type="button" data-act="copy" data-v="${id}">Salin teks</button><button class="btn sm alt" type="button" data-act="wareset" data-v="${id}">Kembalikan teks awal</button></div>`;
}
function vLaporan() {
  const c = ctx(); const w = UI.weeks.laporan || c.reportWeek; const wk = C.WEEKS[w - 1];
  const ch = (id) => weekActual(w, id); const tot = weekActual(w); const tgt = C.weekTarget(P(), w);
  const mo = C.omsetStatusWeek(P(), S(), 'total', w);
  let cum = 0, ok = true; for (const s of C.SEGMENTS) { if (s.week > w) break; const v = C.segValue(S(), s.id, 'total', P()); if (v === null) { ok = false; break; } cum += v; }
  const cu = C.catchUp(P(), S(), 'total', w); const fin = kpiEntry(w, 'finance');
  const n1 = (x) => (x === null || x === undefined ? ISI : C.fmtNum(x, 1));
  const hilmi = `*ANGKA MINGGU KE-${w}*
Total: ${n1(tot)} jt (target ${n1(tgt)} jt) · ${tot === null ? ISI : C.fmtPct((tot / tgt) * 100)}
Resto ${n1(ch('resto'))} | Nasi box ${n1(ch('nasibox'))} | Katering ${n1(ch('katering'))}
EO ${n1(ch('event'))} | Bazar & OTR ${n1(ch('bazar'))} | Keagenan ${n1(ch('keagenan'))}
Kumulatif bulan: ${mo.incomplete ? ISI : n1(mo.actual)} / ${n1(mo.target)} jt (${mo.incomplete ? ISI : C.fmtPct(mo.pct)})
Kumulatif tahun: ${ok ? C.fmtNum(cum / 1000, 2) + ' M' : ISI} / ${C.fmtNum(C.targetRange(P(), 'total', 0, 364) / 1000, 0)} M
${w < 52 ? `Target catch-up mg ${w + 1}: ${cu && cu.value !== null ? n1(cu.value) : ISI} jt` : 'Minggu terakhir 2027: tidak ada catch-up'}
Belanja bahan ÷ omset: ${fin && fin.v && fin.v.rasio !== undefined ? C.fmtNum(fin.v.rasio, 1) : ISI}%
Piutang >14 hari: ${fin && fin.v && fin.v.piutang !== undefined ? C.fmtNum(fin.v.piutang, 0) + ' klien' : ISI}`;
  let h = `<h1>Laporan WA</h1><p class="sub">Templat laporan disusun otomatis dari data yang sudah diisi (format Panduan hlm 12). Bagian yang belum ada datanya ditulis <strong>${ISI}</strong>: ganti langsung di kotak teks (tombol <em>Isian berikutnya</em> menandai yang belum diganti), lalu klik <strong>Kirim ke WhatsApp</strong>. Di HP, aplikasi WhatsApp terbuka dengan teks ini: pilih grup PIC lalu kirim. Di komputer, muncul halaman WhatsApp lebih dulu: pilih buka di WhatsApp Desktop atau WhatsApp Web (harus sudah masuk), lalu pilih grup. ${esc(P().panduan.kapanDikirim || '')}</p><div class="spread">${weekPicker(w, 'week')}</div>`;
  h += `<h2>Angka dari Finance (Minggu)</h2><div class="card">${waBox('wa-hilmi', w + ':hilmi', hilmi, 'angka Finance')}</div>`;
  h += `<h2>Laporan per PIC</h2><div class="grid g2">`;
  for (const d of P().divisions) {
    const e = kpiEntry(w, d.id); const rows = kpiRows(d, w); const st = rows[0];
    const main = st.omset ? `target ${n1(st.omset.target)} jt | aktual ${st.omset.incomplete ? ISI : n1(st.omset.actual)} jt | ${st.omset.incomplete ? ISI : C.fmtPct(st.omset.pct)} (kumulatif ${C.MONTHS[st.omset.month]})` : `target ${kTarget(st.k, w)} | aktual ${st.v !== undefined ? valText(st.k, st.v, true) : ISI}`;
    const sup = rows.slice(1).map((r, i) => `   ${'abc'[i]}. ${r.k.nama}: target ${kTarget(r.k, w)} | aktual ${r.v !== undefined ? valText(r.k, r.v, true) : ISI}`).join('\n');
    const rc = (e && e.rencana) || {}; const pr = (e && e.prioritas) || [];
    // Baris rencana hanya perlu diisi kalau ada KPI merah. Semua KPI sudah ada nilainya & tidak ada yang merah → "-".
    const adaMerah = rows.some((r) => r.status === 'm'); const semuaAda = rows.every((r) => r.status);
    const rencanaLine = rc.apa || rc.siapa || rc.selesai || adaMerah || !semuaAda
      ? `apa ${rc.apa || ISI} | siapa ${rc.siapa || ISI} | selesai ${rc.selesai ? fmtDate(rc.selesai) : ISI}`
      : '- (tidak ada KPI merah)';
    const txt = `*LAPORAN MINGGUAN – ${d.nama.toUpperCase()}*
Minggu ke-${w} (tgl ${C.labelDay(wk.a)} s.d. ${C.labelDay(wk.b)}) · PIC: ${d.pic}

1. Angka utama: ${main}
   Status: ${st.status ? C.STATUS_NAME[st.status].toUpperCase() : ISI}
2. KPI pendukung:
${sup || '   -'}
3. Yang berhasil minggu ini: ${(e && e.berhasil) || ISI}
4. Kendala & butuh bantuan dari: ${(e && e.kendala) || ISI}
5. Kalau merah, rencana perbaikan:
   ${rencanaLine}
6. 3 prioritas minggu depan:
   a. ${pr[0] || ISI} b. ${pr[1] || ISI} c. ${pr[2] || ISI}`;
    h += `<div class="card"><div class="spread"><h3>${esc(d.nama)}</h3>${badge(st.status)}</div>${waBox('wa-' + d.id, w + ':' + d.id, txt, d.nama)}</div>`;
  }
  return h + `</div>`;
}

// ----------------------------------------------------------------------------- Panduan
function vPanduan() {
  const g = P().panduan; const t = (rows, head) => `<div class="table-wrap"><table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  let h = `<h1>Panduan eksekusi</h1><p class="sub">Rangkuman Panduan Eksekusi Mingguan & KPI 2027. Status angka: ${esc(g.statusAngka)}</p>`;
  h += `<div class="grid g2"><div class="card accent"><h3>Siklus satu minggu</h3><ol class="list">${g.siklus.map(([a, b]) => `<li><strong>${esc(a)}.</strong> ${esc(b)}</li>`).join('')}</ol></div><div class="card accent"><h3>Lima aturan main</h3><ol class="list">${g.aturan.map(([a, b]) => `<li><strong>${esc(a)}.</strong> ${esc(b)}</li>`).join('')}</ol></div></div>`;
  h += `<div class="banner">${esc(g.angkaKosong || '')}</div>`;
  if (g.mingguan) h += `<h2>Target per minggu per kanal (juta rupiah, realistis)</h2>${t(g.mingguan.map((r) => [r[0] + (r[1] ? ' · ' + r[1] : ''), ...r.slice(2)]), ['Kanal & PIC', 'Q1 Jan–Mar', 'Q2 Apr–Jun', 'Q3 Jul–Sep', 'Q4 Okt–Des', 'Setahun'])}<p class="small">Target per minggu = target kuartal ÷ jumlah hari di kuartal × 7. <strong>Catatan angka.</strong> ${esc(g.catatanAngka || '')}</p><p class="tiny">Situs ini menghitung target per hari dari target kuartal per kanal (dibulatkan ke 50 jt), jadi target mingguan per kanal di situs bisa berbeda sedikit (kurang dari 1 jt) dari tabel di atas. Total per kuartal dan setahun sama persis.</p>`;
  h += `<h2>Ritme mingguan</h2>${t(g.ritme, ['Hari', 'Fokus', 'Isi'])}<p class="small">Huddle harian 10 menit sebelum buka tetap jalan setiap hari: omset kemarin vs target, fokus hari ini.</p>`;
  h += `<h2>Agenda review Senin (maks. 45 menit)</h2>${t(g.agenda, ['No', 'Bagian', 'Waktu', 'Isi'])}<p class="small"><strong>Disiplin rapat.</strong> ${esc(g.disiplin)}</p>`;
  h += `<h2>Status & eskalasi</h2><div class="grid g3">${g.status.map(([s, a, b]) => `<div class="card">${badge(s, a)}<p class="small">${esc(b)}</p></div>`).join('')}</div><div style="margin-top:10px">${t(g.eskalasi, ['Kondisi', 'Yang terjadi', 'Diputuskan oleh'])}</div>`;
  h += `<h2>Resto dikejar harian</h2>${t(g.restoHarian, ['Kuartal', 'Per minggu (jt)', 'Rata-rata/hari', 'Sen–Kam/hari', 'Jum–Min/hari'])}<p class="small">${esc(g.restoCatatan)}</p>${t(g.restoPendukung, ['KPI resto pendukung', 'Target'])}`;
  h += `<h2>Target kegiatan Sales B2B & event per minggu</h2>${t(g.b2b, ['Kegiatan', 'Q1 (penentu nilai)', 'Q2–Q4 (penjaga omset)', 'Dicatat di'])}<p class="small">${esc(g.b2bCatatan)}</p>`;
  h += `<h2>Volume per minggu</h2>${t(g.volume, ['Kanal', 'Q1', 'Q2', 'Q3', 'Q4'])}<p class="small">${esc(g.volumeCatatan)}</p><div class="banner"><strong>Kapasitas dapur.</strong> ${esc(g.kapasitas)}</div>`;
  h += `<h2>KPI mingguan per divisi</h2>`;
  for (const d of P().divisions) h += `<div class="card" style="margin-bottom:10px"><h3>${esc(d.nama)} <span class="tiny">· ${esc(d.pic)}</span></h3>${t(d.kpi.map((k) => [(k.star ? '★ ' : '') + k.nama, k.target, k.ambang || (k.aturan.jenis === 'omset' ? '≥100% · 90–99% · <90%' : k.aturan.jenis === 'pilih' ? k.aturan.opsi.map((o) => o[1]).join(' · ') : ''), k.sumber]), ['KPI', 'Target', 'Hijau · Kuning · Merah', 'Sumber'])}</div>`;
  h += `<p class="small"><strong>Cara menilai target rupiah.</strong> ${esc(g.caraMenilai || '')}</p><p class="small"><strong>Rasio belanja bahan.</strong> ${esc(g.rasioCatatan)}</p>`;
  h += `<h2>Istilah</h2><dl class="kv">${g.istilah.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  return h;
}

// ----------------------------------------------------------------------------- Owner
function vOwner() {
  if (!isOwner() || !P().owner) return '<p>Halaman ini khusus owner.</p>';
  const o = P().owner; const t = ytd('total'); const fin = S().finance || {};
  const ui = o.ui || {}; const T = ui.teks || {}; const pb = o.proforma.pembagian;
  let h = `<h1>${esc(T.judul)}</h1><div class="banner bad">${esc(ui.banner || '')}</div>`;
  h += `<h2>${esc(T.progres)}</h2><div class="grid g3">${o.skenario.total.map((v, i) => tile((ui.skenarioNama || [])[i] || '', fmtPct((t.actual / v) * 100), `${fmtJt(t.actual)} dari ${fmtJt(v, { dM: 0 })} · dipakai untuk: ${esc(o.skenario.dipakai[i])}`, i === 1)).join('')}</div>`;
  // Laporan keuangan bulanan
  h += `<h2>${esc(T.labaRugi)}</h2><p class="sub small">Boleh ditulis <strong>1 M</strong>, <strong>400 jt</strong>, atau <strong>1.000.000.000</strong>. Angka pendek tanpa satuan dibaca juta (675,5 = Rp675,5 juta). Cek tulisan "= Rp…" di bawah kolom sebelum menyimpan. Tim hanya melihat persentase HPP dan laba. BEP = biaya operasional ÷ margin kotor. Persen biaya dibulatkan ke atas. Bulan yang sudah tersimpan terkunci; untuk mengubah, klik Edit di ujung kanan barisnya (di HP, geser tabel ke kanan).</p>`;
  h += `<div class="table-wrap"><table><thead><tr><th>Bulan</th><th class="num">Omset</th><th class="num">HPP</th><th class="num">Biaya ops</th><th class="num">Laba bersih</th><th class="num">HPP %</th><th class="num">Ops %</th><th class="num">Laba %</th><th class="num">BEP</th><th class="num">Margin of safety</th><th></th></tr></thead><tbody>`;
  // Jumlah per pos hanya dari bulan yang pos itu terisi; persen memakai omset bulan yang sama.
  const sum = {}; for (const k of ['hpp', 'opex', 'laba']) sum[k] = { v: 0, omset: 0, n: 0 }; let omTot = 0, nOm = 0; const warn = [];
  for (let m = 1; m <= 12; m++) {
    const v = (fin[m] && fin[m].v) || {}; const om = v.omset;
    const gm = om && v.hpp != null ? (om - v.hpp) / om : null; const bep = gm > 0 && v.opex != null ? v.opex / gm : null;
    if (om) { omTot += om; nOm++; for (const k of Object.keys(sum)) if (v[k] != null) { sum[k].v += Number(v[k]); sum[k].omset += om; sum[k].n++; } }
    if (om && v.hpp != null && v.opex != null && v.laba != null && Math.abs(om - v.hpp - v.opex - v.laba) > Math.max(1, om * 0.01)) warn.push(`${C.MONTHS[m - 1]}: laba ${fmtJt(v.laba)} ≠ omset − HPP − biaya ops (${fmtJt(om - v.hpp - v.opex)}). Bisa karena ada pos lain (pajak, bunga); cek laporan.`);
    const inp = (f) => `<input class="num" data-uang="jt" ${f === 'laba' ? 'data-minus="1"' : ''} data-fin="${m}.${f}" value="${inVal(v[f])}" ${ATTR_UANG} aria-label="${{ omset: 'Omset', hpp: 'HPP', opex: 'Biaya ops', laba: 'Laba bersih' }[f]} ${C.MONTHS[m - 1]}" style="width:118px"><div class="preview" data-baca></div>`;
    const finSaved = Object.keys(v).length > 0;
    h += `<tr ${lockAttr('fin:' + m, finSaved)}><td>${C.MON3[m - 1]}</td><td class="num">${inp('omset')}</td><td class="num">${inp('hpp')}</td><td class="num">${inp('opex')}</td><td class="num">${inp('laba')}</td><td class="num">${om && v.hpp != null ? C.fmtPctUp((v.hpp / om) * 100) : '—'}</td><td class="num">${om && v.opex != null ? C.fmtPctUp((v.opex / om) * 100) : '—'}</td><td class="num">${om && v.laba != null ? fmtPct((v.laba / om) * 100) : '—'}</td><td class="num">${bep ? fmtJt(bep, { up: true }) : gm !== null && gm <= 0 ? 'tidak ada (margin ≤ 0)' : '—'}</td><td class="num">${bep ? fmtPct(((om - bep) / om) * 100) : '—'}</td><td style="white-space:nowrap"><button class="btn sm" data-act="finsave" data-v="${m}" data-save>Simpan</button> ${editBtn('fin:' + m, finSaved, false)}</td></tr>`;
  }
  h += `</tbody></table></div>`;
  if (warn.length) h += `<div class="banner">${warn.map(esc).join('<br>')}</div>`;
  // Proforma vs aktual
  const pf = o.proforma; const pct = (x) => (x.omset ? (x.v / x.omset) * 100 : null);
  const act = (k, up) => (sum[k].n ? `${fmtJt(sum[k].v)} · ${up ? C.fmtPctUp(pct(sum[k])) : fmtPct(pct(sum[k]))}<div class="tiny">${sum[k].n} bulan</div>` : '—');
  const laba = sum.laba.n ? sum.laba.v : null; const bagi = laba !== null && laba > 0;
  const lkN = Object.values(fin).filter((x) => x && x.v && x.v.omset && x.v.hpp != null).length;
  let lk = 0; for (const x of Object.values(fin)) if (x && x.v && x.v.omset && x.v.hpp != null) lk += x.v.omset - x.v.hpp;
  h += `<h2>${esc(T.proforma)}</h2><div class="table-wrap"><table><thead><tr><th>Pos</th>${pf.kolom.map((k) => `<th class="num">${k}</th>`).join('')}<th class="num">Aktual</th></tr></thead><tbody>
    <tr><td>Omset</td>${pf.omset.map((v) => `<td class="num">${fmtJt(v)}</td>`).join('')}<td class="num">${nOm ? fmtJt(omTot) + `<div class="tiny">${nOm} bulan</div>` : '—'}</td></tr>
    <tr><td>HPP (% omset)</td>${pf.hpp.map((v, i) => `<td class="num">${fmtJt(v)} · ${pf.hppPct[i]}%</td>`).join('')}<td class="num">${act('hpp', true)}</td></tr>
    <tr><td>Laba kotor</td>${pf.labaKotor.map((v) => `<td class="num">${fmtJt(v)}</td>`).join('')}<td class="num">${lkN ? fmtJt(lk) + `<div class="tiny">${lkN} bulan</div>` : '—'}</td></tr>
    <tr><td>Biaya operasional</td>${pf.opex.map((v, i) => `<td class="num">${fmtJt(v)} · ${pf.opexPct[i]}%</td>`).join('')}<td class="num">${act('opex', true)}</td></tr>
    <tr class="total"><td>Laba bersih</td>${pf.laba.map((v, i) => `<td class="num">${fmtJt(v)} · ${pf.labaPct[i]}%</td>`).join('')}<td class="num">${act('laba')}</td></tr>
    <tr><td>${esc(T.ditahan)} ${Math.round(pb.ditahan * 100)}%</td>${pf.ditahan.map((v) => `<td class="num">${fmtJt(v, { dM: 2, d: 1 })}</td>`).join('')}<td class="num">${bagi ? fmtJt(laba * pb.ditahan) : laba !== null ? 'rugi: tidak ada' : '—'}</td></tr>
    ${pb.pemegang.map(([nama, porsi, nilai]) => `<tr><td>${esc(T.dividen)} ${esc(nama)} ${Math.round(porsi * 100)}%</td>${nilai.map((v) => `<td class="num">${fmtJt(v, { dM: 2, d: 1 })}</td>`).join('')}<td class="num">${bagi ? fmtJt(laba * (1 - pb.ditahan) * porsi) : laba !== null ? 'rugi: tidak ada' : '—'}</td></tr>`).join('')}
  </tbody></table></div><p class="tiny">Pembanding 2026: omset ±${fmtJt(o.baseline.omset2026, { dM: 1 })}, laba bersih ±${fmtJt(o.baseline.laba2026, { dM: 1, d: 0 })}. ${esc(ui.proformaCatatan || '')}</p>`;
  if (ui.capexAturan) h += `<h2>${esc(T.capex)} (${esc(ui.capexSumber || '')})</h2><div class="card"><ul class="list">${ui.capexAturan.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  h += `<h2>${esc(T.kanal)}</h2><div class="table-wrap"><table><thead><tr><th>Kanal</th>${(T.kolomSkenario || []).map((x) => `<th class="num">${esc(x)}</th>`).join('')}</tr></thead><tbody>${o.skenario.kanal.map((r) => `<tr><td>${esc(r[0])}</td>${r.slice(1).map((v) => `<td class="num">${fmtJt(v, { dM: 1, d: 0 })}</td>`).join('')}</tr>`).join('')}<tr class="total"><td>Total</td>${o.skenario.total.map((v) => `<td class="num">${fmtJt(v, { dM: 1 })}</td>`).join('')}</tr><tr><td>vs 2026</td>${o.skenario.vs2026.map((v) => `<td class="num">${v}</td>`).join('')}</tr></tbody></table></div>`;
  h += `<h2>${esc(T.bep)}</h2><div class="grid g3">${o.bep.map(([a, b, c2]) => `<div class="card ${a === 'Bahaya' ? 'accent' : ''}"><div class="tile-label">${esc(a)}</div><div class="tile-value">${esc(b)}</div><div class="tile-note">${esc(c2)}</div></div>`).join('')}</div>`;
  h += `<h2>${esc(T.unit)}</h2><div class="table-wrap"><table><thead><tr><th>Kanal</th><th class="num">Per bulan</th><th>Asumsi unit</th><th>Artinya</th></tr></thead><tbody>${o.unit.map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${fmtJt(r[1], { d: 0 })}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>`;
  h += `<h2>${esc(T.risiko)}</h2><div class="table-wrap"><table><thead><tr><th>Risiko</th><th>Peluang</th><th>Dampak</th><th>Mitigasi</th><th>PIC</th></tr></thead><tbody>${o.risiko.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="tiny">Peluang & dampak dinilai ulang setiap QBR.</p>`;
  h += `<h2>${esc(T.duaLapis)}</h2><div class="grid g2"><div class="card"><h3>${esc(T.dibuka)}</h3><ul class="list">${o.dibuka.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div class="card dark"><h3>${esc(T.disimpan)}</h3><ul class="list">${o.rahasia.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`;
  if (ui.tugasCatatan) h += `<p class="small" style="margin-top:14px"><a href="#/program">${esc(ui.tugasCatatan)}</a></p>`;
  return h;
}

// ----------------------------------------------------------------------------- Riwayat & Pengaturan
function vRiwayat() {
  const log = (S().log || []).filter((l) => isOwner() || !l.owner); // mode rapat: entri owner disembunyikan
  return `<h1>Riwayat perubahan</h1><p class="sub">300 perubahan terakhir. Setiap perubahan tercatat atas nama yang dipakai saat masuk.</p><div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Oleh</th><th>Perubahan</th><th>Bagian</th></tr></thead><tbody>${log.map((l) => `<tr><td class="small" style="white-space:nowrap">${fmtTime(l.at)}</td><td>${esc(l.by)} <span class="tiny">(${l.role === 'owner' ? 'owner' : 'tim'})</span></td><td>${esc(l.ringkas)}</td><td class="tiny">${esc(l.ref)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Belum ada perubahan.</td></tr>'}</tbody></table></div>`;
}
function vPengaturan() {
  if (!isOwner()) return '<p>Halaman ini khusus owner.</p>';
  const s = S().settings || {};
  const saved = (key) => s[key] !== undefined && s[key] !== null && s[key] !== '';
  const f = (key, label, type, note) => `<label class="f" ${lockAttr('set:' + key, saved(key))}><span>${label}</span><div class="row"><input ${type === 'date' ? 'type="date"' : type === 'num' ? 'class="num" inputmode="decimal"' : type === 'rb' ? `class="num" data-uang="rb" ${ATTR_UANG}` : ''} data-set="${key}" value="${type === 'rb' ? inUang(s[key], 'rb') : type === 'num' ? inVal(s[key]) : esc(s[key] ?? '')}" style="max-width:260px"><button class="btn sm" data-act="setsave" data-v="${key}" data-save>Simpan</button>${editBtn('set:' + key, saved(key), false)}</div>${type === 'rb' ? `<div class="preview" data-baca></div>${Number(s[key]) >= 1000 ? `<div class="banner bad">Yang tersimpan sekarang <strong>${C.bacaUang(Number(s[key]), 'rb')}</strong>, kemungkinan salah satuan. Kalau maksudnya Rp${fmtNum(Number(s[key]))}, klik Edit lalu tulis <strong>${fmtNum(Number(s[key]))}</strong>.</div>` : ''}` : ''}${note ? `<span class="tiny">${note}</span>` : ''}</label>`;
  return `<h1>Pengaturan (owner)</h1><p class="sub">Isian owner: angka yang masih kosong di Panduan hlm 7 (diisi sebelum minggu pertama Januari), tanggal review Maret (hlm 10), tanggal Raker 2028 (hlm 11), dan tanggal pengesahan angka (hlm 1).</p><div class="card">
  ${f('picSales', 'PIC Sales B2B & event', 'text', 'Menggantikan "[PIC Sales B2B]" di seluruh halaman.')}
  ${f('picKeagenan', 'PIC Keagenan & jastip', 'text', 'Menggantikan "[PIC Keagenan]".')}
  ${f('batasCPL', 'Batas biaya per lead iklan', 'rb', 'Dipakai untuk status KPI Marketing "Biaya per lead". Boleh ditulis 15 rb atau 15.000. Angka pendek dibaca ribuan (15 = Rp15.000).')}
  ${f('agenAwal', 'Angka awal agen/reseller aktif (Januari)', 'num', 'Patokan KPI "agen yang order naik tiap bulan".')}
  ${f('tglReviewMaret', 'Tanggal review bulanan Maret (digeser karena Lebaran)', 'date', 'Menjadi tenggat tugas "Review bulanan Maret".')}
  ${f('tglRaker2028', 'Tanggal Raker 2028', 'date', 'Menjadi tenggat tugas persiapan Raker 2028.')}
  ${f('angkaDisahkan', 'Tanggal angka target disahkan owner', 'date', 'Selama kosong, Ringkasan menampilkan tanda bahwa angka masih usulan.')}</div>
  <h2>Kata sandi</h2><div class="card small"><p>Ada dua kata sandi: <strong>owner</strong> (melihat semua termasuk halaman Owner) dan <strong>tim</strong> (tanpa data owner-only). Keduanya diatur di Vercel → proyek ini → Settings → Environment Variables: <code>OWNER_PASSWORD</code> dan <code>TEAM_PASSWORD</code>, lalu Redeploy. Setelah diganti, semua orang otomatis keluar dan harus masuk lagi.</p></div>`;
}

// ----------------------------------------------------------------------------- login
function renderLogin(cfg) {
  waClear(); // isian teks WA milik sesi sebelumnya tidak boleh terlihat oleh orang berikutnya
  $('#nav').innerHTML = ''; $('#who').innerHTML = '';
  const warn = cfg && cfg.owner === false ? `<div class="banner bad">Kata sandi belum diatur dengan benar${cfg.problem ? ': ' + esc(cfg.problem) : '.'} Owner perlu mengisi <code>OWNER_PASSWORD</code> dan <code>TEAM_PASSWORD</code> (masing-masing minimal 12 karakter, tidak boleh sama) di Vercel → Settings → Environment Variables, lalu Redeploy.</div>` : '';
  $('#app').innerHTML = `<form class="card login" data-form="login"><h1>Masuk</h1><p class="sub">Kontrol eksekusi target 2027. Halaman ini internal.</p>${warn}
  <label class="f"><span>Nama Anda</span><input name="nama" autocomplete="name" maxlength="40" required placeholder="mis. Hilmi"></label>
  <label class="f"><span>Kata sandi</span><input type="password" name="password" autocomplete="current-password" required></label>
  <button class="btn" data-act="login" style="width:100%">Masuk</button><p class="tiny" style="margin-top:10px">Nama dipakai untuk mencatat siapa mengubah apa.</p></form>`;
}

// Tandai bagian [isi] berikutnya di kotak teks (setelah kursor; kembali ke awal kalau sudah di akhir) supaya tinggal diketik.
function waNext(ta) {
  if (!ta) return; const s = ta.value; let i = s.indexOf(ISI, ta.selectionEnd || 0); if (i < 0) i = s.indexOf(ISI);
  if (i < 0) return toast('Tidak ada bagian ' + ISI + ' lagi. Teks siap dikirim.');
  ta.focus({ preventScroll: true }); ta.setSelectionRange(i, i + ISI.length);
  const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; const line = s.slice(0, i).split('\n').length - 1;
  window.scrollTo({ top: Math.max(0, ta.getBoundingClientRect().top + scrollY + line * lh - innerHeight / 3) });
}
// ----------------------------------------------------------------------------- event
// Isian yang belum disimpan: tanya dulu sebelum pindah tampilan
function leaveOk() { if (!UI.dirty) return true; if (confirm('Ada isian yang belum disimpan. Tinggalkan tanpa menyimpan?')) { UI.dirty = false; return true; } return false; }
document.addEventListener('click', (ev) => { const a = ev.target.closest('a[href^="#/"]'); if (a && !leaveOk()) { ev.preventDefault(); ev.stopPropagation(); } }, true);
// Tombol Back browser: kalau ada isian belum disimpan dan pengguna batal, kembalikan alamatnya
let lastHash = location.hash;
window.addEventListener('beforeunload', (ev) => { if (UI.dirty) { ev.preventDefault(); ev.returnValue = ''; } });
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act; const v = el.dataset.v;
  UI.saveFrom = el;
  if (act === 'unlock') { // buka kunci tanpa menggambar ulang halaman (isian lain tetap)
    ev.preventDefault(); const g = lockBox(v); if (!g) return;
    UI.unlocked.add(v); lockFields(g, false);
    const hint = el.nextElementSibling && el.nextElementSibling.matches('[data-lockhint]') ? el.nextElementSibling : null; if (hint) hint.remove();
    el.outerHTML = editBtn(v, true, el.dataset.hint === '1'); const first = g.querySelector('input:not([type=hidden]), select, textarea'); if (first) first.focus();
    return;
  }
  if (act === 'relock') { // batal edit: kembalikan isi tersimpan & kunci lagi
    ev.preventDefault(); const g = lockBox(v); if (!g) return;
    const fields = [...g.querySelectorAll(FIELDS)];
    if (fields.some(changedEl) && !confirm('Batalkan perubahan yang belum disimpan?')) return;
    for (const x of fields) { if (x.type === 'checkbox') x.checked = x.defaultChecked; else if (x.tagName === 'SELECT') x.selectedIndex = defIndex(x); else x.value = x.defaultValue; }
    UI.unlocked.delete(v); lockFields(g, true); el.outerHTML = editBtn(v, true, el.dataset.hint === '1'); const eb = g.querySelector('[data-act=unlock]') || lockBox(v)?.parentElement?.querySelector(`[data-act=unlock][data-v="${CSS.escape(v)}"]`); if (eb) eb.focus();
    recomputeDirty(); refreshKpiBadges(); refreshUang(); return;
  }
  if (['week', 'div', 'cekdiv', 'gokpi', 'gotask', 'month', 'editseg', 'scq'].includes(act) && !leaveOk()) { ev.preventDefault(); return; }
  if (['login', 'saveseg', 'savekpi', 'taskadd', 'ujisave', 'krsave', 'kepsave'].includes(act)) ev.preventDefault();
  if (act === 'login') {
    const f = el.closest('form'); const nama = f.elements.nama.value.trim(); const password = f.elements.password.value;
    if (nama.length < 2) return toast('Isi nama Anda dulu.', true);
    el.disabled = true; const r = await api('/api/login', { nama, password }); el.disabled = false;
    if (!r.ok) return toast((r.data && r.data.error) || 'Gagal masuk', true);
    return load();
  }
  if (act === 'asteam') { if (!leaveOk()) return; UI.asTeam = !UI.asTeam; sessionStorage.setItem('bbk_asTeam', UI.asTeam ? '1' : '0'); const raw = (location.hash || '').replace(/^#\/?/, ''); if (UI.asTeam && ROUTES.some((x) => x[0] === raw && x[2])) { history.replaceState(null, '', '#/ringkasan'); } return render(); }
  if (act === 'wasend') { // HARUS sinkron (tanpa await) supaya tautan tetap dibuka sebagai klik pengguna
    const ta = $('#' + v); const txt = ta ? ta.value.trim() : '';
    if (!txt) { ev.preventDefault(); return toast('Teksnya kosong.', true); }
    const n = countIsi(txt);
    if (n && !confirm(`Masih ada ${n} bagian ${ISI} yang belum diganti. Tetap kirim apa adanya?`)) { ev.preventDefault(); return waNext(ta); }
    const href = waHref(txt); if (!href) { ev.preventDefault(); return toast('Ada karakter yang rusak di teks (mis. emoji terpotong). Hapus lalu coba lagi.', true); }
    el.href = href; return; // tautan resmi WhatsApp: membuka aplikasi di HP, WhatsApp Web/Desktop di komputer
  }
  if (act === 'wanext') return waNext($('#' + v));
  if (act === 'wareset') {
    const ta = $('#' + v); if (!ta) return; const key = ta.dataset.wa;
    if (UI.waEdit[key] === undefined) return toast('Teks masih sama dengan templat awal.');
    if (!confirm('Kembalikan ke templat awal? Ubahan Anda di kotak ini hilang.')) return;
    delete UI.waEdit[key]; waStore(); const y = scrollY; render(); scrollTo(0, y); return toast('Templat disusun ulang dari data terbaru');
  }
  if (act === 'golap') { // teks WA disusun dari data TERSIMPAN: isian yang belum disimpan harus disimpan dulu
    if (UI.dirty) return toast('Ada isian yang belum disimpan. Klik "Simpan laporan" dulu, lalu kirim ke WhatsApp.', true);
    UI.weeks.laporan = Number(el.dataset.w); UI.waFocus = 'wa-' + el.dataset.div; location.hash = '#/laporan'; return;
  }
  if (act === 'logout') { waClear(); await api('/api/logout', {}); D = null; location.hash = ''; return renderLogin({}); }
  if (act === 'week') { UI.weeks[route()] = Math.max(1, Math.min(52, Number(v))); UI.scQ = null; return render(); }
  if (act === 'month') { UI.month = Number(v); UI.editSeg = null; return render(); }
  if (act === 'div') { UI.div = v; return render(); }
  if (act === 'cekdiv') { UI.cekDiv = v; return render(); }
  if (act === 'scq') { UI.scQ = Number(v); return render(); }
  if (act === 'tf') { if (!leaveOk()) return; UI.taskFilter = v; return render(); }
  if (act === 'gokpi') { ev.preventDefault(); UI.div = el.dataset.div; UI.weeks.kpi = Number(el.dataset.w); location.hash = '#/kpi'; return; }
  if (act === 'editseg') { if (el.dataset.m !== undefined) UI.month = Number(el.dataset.m); UI.editSeg = v; render(); const f = $('form[data-form=omset]'); if (f) { f.scrollIntoView({ block: 'start' }); f.querySelector('input').focus({ preventScroll: true }); } return; }
  if (act === 'cancelseg') { UI.editSeg = null; return render(); }
  if (act === 'saveseg' || act === 'clearseg') {
    const f = el.closest('form'); const vals = {};
    if (act === 'saveseg') {
      const kosong = [];
      for (const i of P().inputs) { const t = f.elements[i.id].value; const r = C.parseUang(t, 'jt'); if (r.salah) return toast(`${i.nama}: ${salahUang(t, r, 'jt')}`, true); if (r.n === null) { kosong.push(i.nama); continue; } if (r.n < 0) return toast(`${i.nama} tidak boleh minus.`, true); vals[i.id] = r.n; }
      if (kosong.length) return toast('Isi semua kolom (ketik 0 kalau tidak ada omset): ' + kosong.join(', '), true);
      const seg = C.SEGMENTS.find((x) => x.id === f.dataset.seg); const tgt = C.targetRange(P(), 'total', seg.a, seg.b); const tot = Object.values(vals).reduce((a, b) => a + b, 0);
      if (f.dataset.open && !confirm('Periode ini belum selesai. Simpan sebagai omset penuh periode ini?')) return;
      if ((tot < tgt * 0.2 || tot > tgt * 3) && !confirm(`Total ${fmtJt(tot)} sangat jauh dari target periode ${fmtJt(tgt)}. Angka pendek tanpa satuan dibaca JUTA rupiah (25,5 = Rp25.500.000). Yakin angkanya benar?`)) return;
    } else if (!confirm('Kosongkan omset periode ini?')) return;
    if (await save([{ t: 'omset', seg: f.dataset.seg, base: f.dataset.base || null, v: vals, catatan: act === 'saveseg' ? f.elements.catatan.value : '' }], act === 'saveseg' ? 'Omset tersimpan' : 'Periode dikosongkan')) { const keep = snapshotEdits(null); keepOpen(keep); UI.editSeg = null; render(); restoreEdits(keep); }
    return;
  }
  if (act === 'savekpi') {
    const f = el.closest('form'); const { d, v: vals, errs } = readKpiForm(f);
    if (errs.length) return toast('Angka tidak valid: ' + errs.join('; '), true);
    refreshKpiBadges();
    const rencana = { apa: f.elements.r_apa.value, siapa: f.elements.r_siapa.value, selesai: f.elements.r_selesai.value };
    if (f.dataset.red && !(rencana.apa.trim() && rencana.siapa.trim() && rencana.selesai)) { $('#rencana').scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Ada KPI merah: isi rencana perbaikan (apa, siapa, selesai kapan) dulu.', true); }
    if (f.dataset.yellow && !f.elements.langkah.value.trim()) { f.elements.langkah.focus(); return toast('Ada KPI kuning: tulis 1 langkah untuk mengejar minggu ini (Panduan hlm 12).', true); }
    return save([{ t: 'kpi', week: Number(f.dataset.w), div: d.id, base: f.dataset.base || null, v: vals, langkah: f.elements.langkah.value, berhasil: f.elements.berhasil.value, kendala: f.elements.kendala.value, rencana, prioritas: [0, 1, 2].map((i) => f.elements['p' + i].value) }], `Laporan ${d.nama} tersimpan`);
  }
  if (act === 'reload') { if (!D) return location.reload(); if (!leaveOk()) return; const g = await api('/api/data'); if (g.ok) { const y = scrollY; setData(g.data); render(); scrollTo(0, y); toast('Data terbaru dimuat'); } else toast('Gagal memuat data', true); return; }
  if (act === 'notulen') { // notulen review Senin: keputusan + tugas (Panduan: disimpan bersama notulen, dibagikan ≤24 jam)
    const w = Number(v); const wk = C.WEEKS[w - 1]; const k = S().keputusan && S().keputusan[w]; const tg = allTasks().filter((t) => t.grup === `Review mg ${w}`);
    const txt = `*NOTULEN REVIEW MINGGU KE-${w}* (${C.weekLabel(wk)})\n\nKeputusan minggu ini:\n${k ? k.teks : ISI}\n\nTugas (apa · siapa · kapan):\n${tg.length ? tg.map((t, i) => `${i + 1}. ${t.judul} · ${t.picNow || ISI} · ${t.due ? fmtDate(t.due) : ISI}`).join('\n') : '-'}`;
    try { await navigator.clipboard.writeText(txt); toast('Notulen disalin'); } catch { prompt('Salin teks notulen:', txt); }
    return;
  }
  if (act === 'kepsave') { const f = el.closest('form'); return save([{ t: 'keputusan', week: Number(f.dataset.w), base: f.dataset.base || null, teks: f.elements.teks.value }], 'Keputusan tersimpan'); }
  if (act === 'gotask') { UI.newTaskGrup = v; UI.taskGrup = ''; UI.taskFilter = 'aktif'; location.hash = '#/program'; setTimeout(() => { const f = $('form[data-form=taskadd]'); if (f) { f.scrollIntoView({ block: 'center' }); f.elements.judul.focus(); } }, 50); return; }
  if (act === 'tasknote') { // kirim hanya kolom yang berubah, supaya PIC bawaan (dari Pengaturan) tidak dibekukan
    const t = allTasks().find((x) => x.id === v) || {}; const pic = $(`[data-tpic="${v}"]`).value.trim(); const cat = $(`[data-tnote="${v}"]`).value;
    const op = { t: 'task', id: v }; if (cat !== (t.catatan || '')) op.catatan = cat; if (pic !== (t.picNow || '')) op.pic = pic;
    if (op.catatan === undefined && op.pic === undefined) { const rb = el.closest('[data-lock]') && el.closest('[data-lock]').querySelector('[data-act=relock]'); if (rb) rb.click(); return toast('Tidak ada perubahan.'); }
    return save([op], 'Tersimpan');
  }
  if (act === 'taskdel') { if (!confirm('Hapus tugas tambahan ini?')) return; return save([{ t: 'taskDel', id: v }], 'Tugas dihapus'); }
  if (act === 'taskadd') { const f = el.closest('form'); if (!f.elements.judul.value.trim()) return toast('Isi nama tugasnya.', true); return save([{ t: 'taskAdd', judul: f.elements.judul.value, pic: f.elements.pic.value, due: f.elements.due.value, grup: f.elements.grup.value, ownerOnly: f.elements.ownerOnly ? f.elements.ownerOnly.checked : false }], 'Tugas ditambahkan').then((ok) => { if (ok) { UI.newTaskGrup = null; const keep = snapshotEdits($('form[data-form=taskadd]')); keepOpen(keep); render(); restoreEdits(keep); } return ok; }); }
  if (act === 'gatesave') {
    const kep = $(`[data-gdec="${v}"]`).value, cat = $(`[data-gnote="${v}"]`).value;
    if (!kep && cat.trim()) return toast('Pilih keputusannya dulu (Lanjut / Percepat / Rem). Catatan tanpa keputusan tidak tersimpan.', true);
    if (!kep && S().gates[v] && !confirm('Hapus keputusan gate ini?')) return;
    return save([{ t: 'gate', id: v, keputusan: kep, catatan: cat }], kep ? 'Keputusan gate tersimpan' : 'Keputusan gate dihapus');
  }
  if (act === 'ujisave') { const f = el.closest('form');
    if (!f.elements.v.value && (f.elements.tanggal.value || f.elements.catatan.value.trim())) return toast('Pilih hasil uji dulu (Lolos / Gagal). Tanggal & catatan tanpa hasil tidak tersimpan.', true);
    if (!f.elements.v.value && S().metrics.ujiKapasitas && !confirm('Hapus hasil uji kapasitas?')) return;
    return save([{ t: 'metric', key: 'ujiKapasitas', value: f.elements.v.value, tanggal: f.elements.tanggal.value, catatan: f.elements.catatan.value }], 'Hasil uji tersimpan'); }
  if (act === 'krsave') { const f = el.closest('form'); const n = parseNum(f.elements.v.value); if (n !== null && (isNaN(n) || n < 0)) return toast('Angka tidak valid', true); return save([{ t: 'metric', key: 'klienRepeat', value: n }], 'Tersimpan'); }
  if (act === 'finsave') {
    const vals = {}; for (const f of ['omset', 'hpp', 'opex', 'laba']) { const nm = { omset: 'Omset', hpp: 'HPP', opex: 'Biaya operasional', laba: 'Laba bersih' }[f]; const t = $(`[data-fin="${v}.${f}"]`).value; const r = C.parseUang(t, 'jt'); if (r.salah) return toast(`${nm}: ${salahUang(t, r, 'jt')}`, true); if (r.n === null) continue; if (f !== 'laba' && r.n < 0) return toast(`${nm} tidak boleh minus.`, true); vals[f] = r.n; }
    if (Object.keys(vals).length && vals.omset === undefined) return toast('Omset bulan itu wajib diisi.', true);
    if (vals.omset !== undefined && vals.omset <= 0) return toast('Omset harus lebih dari 0.', true);
    if (vals.hpp !== undefined && vals.omset !== undefined && vals.hpp > vals.omset) return toast('HPP lebih besar dari omset: periksa tulisan "= Rp…" di bawah kolomnya.', true);
    if (!Object.keys(vals).length && !confirm('Kosongkan laporan keuangan bulan ini?')) return;
    if (vals.omset !== undefined) { // salah satuan (mis. 1,7 padahal maksudnya 1,7 M) ketahuan dari jaraknya ke target bulan
      const tgt = monthProgress(Number(v) - 1).monthT;
      if ((vals.omset < tgt * 0.2 || vals.omset > tgt * 3) && !confirm(`Omset ${C.MONTHS[Number(v) - 1]} terbaca ${C.bacaUang(vals.omset)}, sangat jauh dari target bulan itu ${fmtJt(tgt)}. ${vals.omset < tgt ? 'Kalau maksudnya miliar, tulis pakai M (mis. 1,7 M).' : 'Periksa lagi angka dan satuannya.'} Periksa juga kolom lainnya. Tetap simpan?`)) return;
      const kecil = [['hpp', 'HPP'], ['opex', 'Biaya ops']].filter(([k]) => vals[k] !== undefined && vals[k] < vals.omset * 0.01);
      if (kecil.length && !confirm(`${kecil.map(([k, n]) => `${n} terbaca ${C.bacaUang(vals[k])}`).join(' dan ')}, kurang dari 1% omset ${C.bacaUang(vals.omset)}. Periksa satuannya (M / jt). Tetap simpan?`)) return;
    }
    const lama = (S().finance && S().finance[v] && S().finance[v].v) || {}; const NM = { omset: 'Omset', hpp: 'HPP', opex: 'Biaya operasional', laba: 'Laba bersih' };
    const hilang = Object.keys(vals).length ? ['hpp', 'opex', 'laba'].filter((k) => lama[k] != null && vals[k] === undefined) : [];
    if (hilang.length && !confirm(`${hilang.map((k) => `${NM[k]} (sebelumnya ${fmtJt(lama[k])})`).join(', ')} bulan ${C.MONTHS[Number(v) - 1]} akan dihapus. Lanjutkan?`)) return;
    return save([{ t: 'fin', month: Number(v), v: vals }], 'Laporan keuangan tersimpan');
  }
  if (act === 'setsave') { const inp = $(`[data-set="${v}"]`); let val = inp.value; if (inp.dataset.uang) { const r = C.parseUang(val, inp.dataset.uang); if (r.salah) return toast(salahUang(val, r, inp.dataset.uang), true); if (r.n < 0) return toast('Tidak boleh minus.', true); val = r.n; } else if (inp.classList.contains('num')) { const n = parseNum(val); if (n !== null && isNaN(n)) return toast('Angka tidak valid', true); val = n; } return save([{ t: 'setting', key: v, value: val }], 'Pengaturan tersimpan'); }
  if (act === 'copy') { const x = $('#' + v); const txt = x.value !== undefined ? x.value : x.textContent; try { await navigator.clipboard.writeText(txt); toast('Teks disalin'); } catch { if (x.select) { x.focus(); x.select(); } toast('Tidak bisa menyalin otomatis; teks sudah diblok, salin manual.', true); } }
});
document.addEventListener('change', (ev) => {
  const el = ev.target; const c = el.dataset.chg; if (!c) return;
  UI.saveFrom = el;
  if (c === 'week') { if (!leaveOk()) { const o = [...el.options].find((x) => x.defaultSelected); if (o) el.value = o.value; return; } UI.weeks[route()] = Number(el.value); UI.scQ = null; return render(); }
  if (c === 'kpiprev') return refreshKpiBadges();
  if (c === 'tgrup') { if (!leaveOk()) { const o = [...el.options].find((x) => x.defaultSelected); if (o) el.value = o.value; return; } UI.taskGrup = el.value; return render(); }
  if (c === 'tstatus') return save([{ t: 'task', id: el.dataset.v, status: el.value }], 'Status diperbarui').then((ok) => { if (!ok && D) render(); });
  if (c === 'cek') return save([{ t: 'cek', week: Number(el.dataset.w), div: el.dataset.div, i: Number(el.dataset.i), done: el.checked }], el.checked ? 'Dicentang' : 'Centang dibatalkan').then((ok) => { if (!ok && D) render(); });
});
document.addEventListener('input', (ev) => {
  const ch = ev.target.dataset.chg;
  if (ev.target.dataset.wa !== undefined) { // teks laporan WA: bukan isian yang disimpan ke server
    const ta = ev.target; fitWa(ta); if (ta.value === ta.dataset.orig) delete UI.waEdit[ta.dataset.wa]; else UI.waEdit[ta.dataset.wa] = ta.value; waStore();
    const a = ta.parentElement.querySelector('a.wa-send'); const href = waHref(ta.value); if (a && href) a.href = href;
    const info = ta.nextElementSibling; if (info && info.matches('[data-wainfo]')) { const h = waInfo(ta.value, ta.value !== ta.dataset.orig); if (info.innerHTML !== h) info.innerHTML = h; }
    return;
  }
  if ((ev.target.closest('form, .card') || ev.target.dataset.fin) && ev.target.dataset.in !== 'tq' && !['cek', 'tstatus', 'week', 'tgrup', 'kpiprev'].includes(ch) || (ch === 'kpiprev' && ev.target.closest('form'))) UI.dirty = true;
  if (ev.target.dataset.uang) refreshUang(ev.target);
  const c = ev.target.dataset.in; if (!c) return;
  if (c === 'omsetprev') refreshOmsetPreview();
  if (c === 'kpiprev') refreshKpiBadges();
  if (c === 'tq') { if (UI.dirty && !leaveOk()) { ev.target.value = UI.taskQ || ''; return; } UI.taskQ = ev.target.value; const pos = ev.target.selectionStart; render(); const i = $('[data-in=tq]'); i.focus(); i.setSelectionRange(pos, pos); }
});
document.addEventListener('submit', (ev) => ev.preventDefault());
window.addEventListener('hashchange', () => { if (UI.dirty && !leaveOk()) { history.replaceState(null, '', lastHash); return; } lastHash = location.hash; UI.unlocked.clear(); render(); $('#app').focus(); window.scrollTo(0, 0); });

function setData(d) {
  D = d; UI.loadedAt = Date.now();
  const st = Date.parse(d.serverTime); if (isFinite(st)) UI.skew = st - Date.now(); // selisih jam HP vs server
}
async function load() {
  const r = await api('/api/data');
  if (r.status === 401) return renderLogin(r.data && r.data.configured);
  if (!r.ok) { $('#app').innerHTML = `<div class="banner bad">${esc((r.data && r.data.error) || 'Gagal memuat data.')}</div><button class="btn" data-act="reload">Muat ulang</button>`; return; }
  setData(r.data); render();
}
load();
// Data dimuat ulang otomatis saat tab dibuka lagi (mis. Scorecard dibuka sejak pagi), kecuali
// sedang ada isian yang belum disimpan.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !D || UI.dirty || Date.now() - UI.loadedAt < 60000) return;
  const r = await api('/api/data'); if (r.ok && !UI.dirty) { const y = window.scrollY; setData(r.data); render(); window.scrollTo(0, y); }
});
