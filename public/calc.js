// Mesin hitung bersama (browser & server). Tidak berisi angka rahasia: semua angka datang dari
// objek `plan` yang dikirim server sesuai hak akses. Satuan uang: juta rupiah.
//
// Dasar rumus — Panduan hlm 3: target per minggu = target kuartal ÷ jumlah hari di kuartal × 7.
// Jadi setiap hari punya target harian = target kuartal ÷ hari kuartal; minggu, bulan, kumulatif
// semuanya dijumlah dari target harian ini.

export const YEAR = 2027;
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // 2027 bukan tahun kabisat
export const MONTH_START = MDAYS.reduce((a, d, i) => (a.push(i ? a[i - 1] + MDAYS[i - 1] : 0), a), []);
export const QUARTER_START = [0, 90, 181, 273];
export const QUARTER_DAYS = [90, 91, 92, 92];
export const DAYS_IN_YEAR = 365;

export function monthDays(m) { return MDAYS[m]; }
export function quarterOfDay(i) { return i < 90 ? 0 : i < 181 ? 1 : i < 273 ? 2 : 3; }
export function monthOfDay(i) { let m = 11; while (MONTH_START[m] > i) m--; return m; }
export function dayIndex(iso) { // 'YYYY-MM-DD' (2027) → 0..364
  const [y, m, d] = iso.split('-').map(Number);
  if (y < YEAR) return -1; if (y > YEAR) return DAYS_IN_YEAR;
  return MONTH_START[m - 1] + d - 1;
}
export function isoOfDay(i) {
  const m = monthOfDay(i); const d = i - MONTH_START[m] + 1;
  return `${YEAR}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
export function labelDay(i) { const m = monthOfDay(i); return `${i - MONTH_START[m] + 1} ${MON3[m]}`; }

// Tanggal hari ini di WIB (Asia/Jakarta), format YYYY-MM-DD.
export function todayWIB(now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

// ---- Kalender 52 minggu (Panduan hlm 10–11): mg 1 = 1–10 Jan, mg 2–51 Senin–Minggu, mg 52 = 27–31 Des.
export const WEEKS = (() => {
  const w = [{ n: 1, a: 0, b: 9 }];
  for (let n = 2; n <= 51; n++) { const a = 10 + (n - 2) * 7; w.push({ n, a, b: a + 6 }); }
  w.push({ n: 52, a: 360, b: 364 });
  // Bagian kuartal mengikuti pengelompokan tabel di PDF (mg 1–13 Q1, 14–26 Q2, 27–39 Q3, 40–52 Q4).
  return w.map((x) => ({ ...x, q: Math.floor((x.n - 1) / 13), days: x.b - x.a + 1 }));
})();
export function weekOfDay(i) { return WEEKS.find((w) => i >= w.a && i <= w.b) || null; }
export function weekLabel(w) {
  const ma = monthOfDay(w.a), mb = monthOfDay(w.b);
  const da = w.a - MONTH_START[ma] + 1, db = w.b - MONTH_START[mb] + 1;
  return ma === mb ? `${da}–${db} ${MON3[mb]}` : `${da} ${MON3[ma]}–${db} ${MON3[mb]}`;
}

// ---- Segmen = potongan minggu di dalam satu bulan. Minggu yang melewati pergantian bulan dipecah
// dua supaya status "kumulatif bulan berjalan" (Panduan hlm 7) bisa dihitung tepat.
export const SEGMENTS = (() => {
  const out = [];
  for (const w of WEEKS) {
    let a = w.a;
    while (a <= w.b) {
      const m = monthOfDay(a); const end = Math.min(w.b, MONTH_START[m] + MDAYS[m] - 1);
      out.push({ id: `${w.n}-${m + 1}`, week: w.n, m, a, b: end, days: end - a + 1 });
      a = end + 1;
    }
  }
  return out;
})();
export function segmentsOfWeek(n) { return SEGMENTS.filter((s) => s.week === n); }

// ---- Target
// ch: id kanal, 'total' (semua kanal), 'baru' (semua selain resto), atau array id kanal.
export function chList(plan, ch) {
  if (Array.isArray(ch)) return ch;
  if (ch === 'total') return plan.channels.map((c) => c.id);
  if (ch === 'baru') return plan.channels.map((c) => c.id).filter((c) => c !== 'resto');
  return [ch];
}
export function dailyRate(plan, ch, i, scen = 'realistis') {
  const q = quarterOfDay(i);
  if (scen === 'harapan') { if (ch !== 'total') throw new Error('Skenario harapan hanya tersedia untuk total'); return plan.harapanQuarter[q] / QUARTER_DAYS[q]; }
  return chList(plan, ch).reduce((s, c) => s + plan.quarterTarget[c][q] / QUARTER_DAYS[q], 0);
}
export function targetRange(plan, ch, a, b, scen) { // a..b inklusif (indeks hari)
  let s = 0; for (let i = Math.max(0, a); i <= Math.min(b, DAYS_IN_YEAR - 1); i++) s += dailyRate(plan, ch, i, scen);
  return s;
}
export function weekTarget(plan, n, ch = 'total', scen) { const w = WEEKS[n - 1]; return targetRange(plan, ch, w.a, w.b, scen); }
export function monthTarget(plan, m, ch = 'total', scen) { return targetRange(plan, ch, MONTH_START[m], MONTH_START[m] + MDAYS[m] - 1, scen); }
export function quarterTarget(plan, q, ch = 'total', scen) { return targetRange(plan, ch, QUARTER_START[q], QUARTER_START[q] + QUARTER_DAYS[q] - 1, scen); }

// ---- Aktual
export function segValue(state, segId, ch, plan) { // null = belum diisi
  const row = state.omset && state.omset[segId];
  if (!row) return null;
  let s = 0;
  for (const c of chList(plan, ch)) {
    const chan = plan.channels.find((x) => x.id === c);
    for (const inp of chan.inputs) s += Number(row.v && row.v[inp]) || 0;
  }
  return s;
}
export function isSegFilled(state, segId) { return !!(state.omset && state.omset[segId]); }

// Aktual & target dari hari a s.d. hari b, hanya menghitung segmen yang seluruhnya berada di rentang.
export function actualRange(plan, state, ch, a, b) {
  let s = 0, missing = 0, filled = 0;
  for (const seg of SEGMENTS) {
    if (seg.a < a || seg.b > b) continue;
    const v = segValue(state, seg.id, ch, plan);
    if (v === null) missing++; else { s += v; filled++; }
  }
  return { actual: s, missing, filled };
}

// Hari terakhir yang datanya sudah masuk berurutan dari 1 Jan (tanpa lubang). -1 = belum ada.
export function lastContinuousDay(state) {
  let last = -1;
  for (const seg of SEGMENTS) { if (isSegFilled(state, seg.id)) last = seg.b; else break; }
  return last;
}
export function lastFilledDay(state) {
  let last = -1; for (const seg of SEGMENTS) if (isSegFilled(state, seg.id)) last = seg.b; return last;
}

// ---- Status (Panduan hlm 12): Hijau ≥100%, Kuning 90–99%, Merah <90%. Perbandingan memakai nilai
// persen mentah (tidak dibulatkan) agar 99,96% tetap kuning; tampilan persen dibulatkan ke bawah.
export function statusPct(pct) { if (pct === null || !isFinite(pct)) return null; return pct >= 100 ? 'h' : pct >= 90 ? 'k' : 'm'; }
export function pctFloor(p) { return Math.floor(p * 10 + 1e-9) / 10; }

// Status omset satu kanal/kelompok untuk minggu n: kumulatif bulan berjalan (bulan dari hari
// terakhir minggu itu) dibanding target bulan berjalan sampai hari terakhir minggu itu.
export function omsetStatusWeek(plan, state, ch, n) {
  const w = WEEKS[n - 1]; const m = monthOfDay(w.b); const a = MONTH_START[m];
  const t = targetRange(plan, ch, a, w.b);
  const r = actualRange(plan, state, ch, a, w.b);
  if (r.missing > 0) return { status: null, actual: r.actual, target: t, pct: null, month: m, incomplete: true };
  const pct = t > 0 ? (r.actual / t) * 100 : null;
  return { status: statusPct(pct), actual: r.actual, target: t, pct, month: m, incomplete: false };
}

// Target catch-up minggu berikutnya (Panduan hlm 4):
// (target bulan − omset s.d. hari ini) ÷ sisa hari di bulan itu × 7.
// Untuk minggu berikutnya yang melewati akhir bulan, hari-hari di bulan baru memakai target dasar
// (kekurangan bulan lama tidak dibawa ke bulan baru, karena yang dinilai bulan berjalan).
// Catch-up = target yang DINAIKKAN (Panduan hlm 13, istilah): kalau omset sudah di atas jalur,
// target minggu depan tidak diturunkan di bawah target dasar (bisa juga negatif kalau tidak dibatasi).
export function catchUp(plan, state, ch, n) {
  if (n >= 52) return null;
  const w = WEEKS[n - 1]; const next = WEEKS[n];
  const m = monthOfDay(w.b); const monthEnd = MONTH_START[m] + MDAYS[m] - 1;
  const base = targetRange(plan, ch, next.a, next.b);
  const r = actualRange(plan, state, ch, MONTH_START[m], w.b);
  if (r.missing > 0) return { week: next.n, value: null, base, reason: 'Ada minggu di bulan ini yang omsetnya belum diisi.' };
  const sisa = monthEnd - w.b;
  if (sisa <= 0) return { week: next.n, value: base, base, rate: null, sisa: 0, note: 'Bulan baru dimulai: target kembali ke target dasar.' };
  const mt = targetRange(plan, ch, MONTH_START[m], monthEnd);
  const rate = (mt - r.actual) / sisa;
  const daysIn = Math.min(next.b, monthEnd) - next.a + 1;
  const daysOut = next.days - daysIn;
  const raw = rate * daysIn + (daysOut > 0 ? targetRange(plan, ch, monthEnd + 1, next.b) : 0);
  const value = Math.max(raw, base);
  return { week: next.n, value, raw, base, rate, sisa, monthTarget: mt, actualToDate: r.actual, daysIn, daysOut, diAtasJalur: raw < base };
}

// ---- Aturan status KPI (lihat lib/plan.js)
export function kpiStatus(kpi, value, ctx) {
  const r = kpi.aturan;
  if (r.jenis === 'omset') return null; // dihitung terpisah
  if (value === undefined || value === null || value === '') return null;
  if (r.mulaiSetelah && ctx.weekEnd !== undefined && ctx.weekEnd <= dayIndex(r.mulaiSetelah)) return null; // belum berlaku
  if (r.jenis === 'pilih') return ['h', 'k', 'm'].includes(value) ? value : null;
  if (r.jenis === 'b2b3') {
    const t = ctx.q === 0 ? ctx.plan.b2b.q1 : ctx.plan.b2b.q234;
    const v = value || {};
    const keys = ['kunjungan', 'sampel', 'penawaran'];
    if (keys.some((k) => v[k] === undefined || v[k] === null || v[k] === '')) return null;
    const kurang = keys.filter((k) => Number(v[k]) < t[k]).length;
    return kurang === 0 ? 'h' : kurang === 1 ? 'k' : 'm';
  }
  const x = Number(value); if (!isFinite(x)) return null;
  if (r.jenis === 'hari') { const d = ctx.days || 7; return x >= d ? 'h' : x >= d - 1 ? 'k' : 'm'; } // 7/7 · 6/7 · ≤5/7, ikut jumlah hari minggu itu
  if (r.jenis === 'gte') return x >= r.g ? 'h' : x >= r.k ? 'k' : 'm';
  if (r.jenis === 'lte') return x <= r.g ? 'h' : x <= r.k ? 'k' : 'm';
  if (r.jenis === 'hpp') { const t = r.target[ctx.q]; return x <= t ? 'h' : x <= t + 2 ? 'k' : 'm'; }
  if (r.jenis === 'cpl') {
    const batas = Number(ctx.settings && ctx.settings.batasCPL);
    if (!batas || !isFinite(batas) || batas >= 1000) return null; // ≥ Rp1 juta per lead: pasti salah satuan, jangan dinilai hijau
    return x <= batas ? 'h' : x <= batas * 1.1 ? 'k' : 'm';
  }
  return null;
}

// ---- Format angka gaya Indonesia
const nf = (d) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
export function fmtNum(x, d = 0) { return x === null || x === undefined || !isFinite(x) ? '—' : nf(d).format(x); }
export function fmtJt(x, opt = {}) { // x dalam juta rupiah
  if (x === null || x === undefined || !isFinite(x)) return '—';
  const neg = x < 0; const a = Math.abs(x);
  // opt.up: target dalam MILIAR dibulatkan ke atas (Rp5,187 M tampil Rp5,19 M, bukan turun), karena
  // pembulatan biasa di 2 desimal bisa menyembunyikan sampai Rp5 jt. Angka juta (1 desimal) dibulatkan biasa
  // supaya sama persis dengan tabel Panduan (mis. 184,6 jt).
  const dM = opt.dM ?? 2, d = opt.d ?? 1;
  const r = (v, k) => (opt.up && !neg ? Math.ceil(v * 10 ** k - 1e-9) / 10 ** k : v);
  const s = a >= 1000 ? 'Rp' + nf(dM).format(r(a / 1000, dM)) + ' M' : 'Rp' + nf(d).format(a) + ' jt';
  return (neg ? '−' : '') + s;
}
export function fmtPct(p, d = 1) { // dibulatkan ke bawah agar 99,96% tidak tampil "100%" padahal kuning
  if (p === null || p === undefined || !isFinite(p)) return '—';
  const f = Math.pow(10, d); return nf(d).format(Math.floor(p * f + 1e-9) / f) + '%';
}
// Persen biaya (HPP, biaya ops): dibulatkan ke ATAS supaya 64,05% tidak tampil 64,0% padahal di atas batas.
export function fmtPctUp(p, d = 1) {
  if (p === null || p === undefined || !isFinite(p)) return '—';
  const f = Math.pow(10, d); return nf(d).format(Math.ceil(p * f - 1e-9) / f) + '%';
}
export const STATUS_NAME = { h: 'Hijau', k: 'Kuning', m: 'Merah' };

// ---- Membaca isian uang. dasar 'jt' = disimpan dalam juta rupiah, 'rb' = dalam ribu rupiah.
// Diterima: 1 M · 1,5 miliar · 400 jt · 500 rb · 1.000.000.000 · 1000000000 · angka saja (dalam satuan dasar).
// Tulisan yang bisa berarti dua hal DITOLAK, tidak ditebak. Hasil: { n } (null = kosong) atau { salah: 'ambigu' | 'koma' | 'besar' | 'kecil' | 'format' }.
const UANG = { jt: { nilai: 1e6, maks: 1e5, rupiahMulai: 1e6 }, rb: { nilai: 1e3, maks: 999.999, rupiahMulai: 1e3 } };
const SATUAN = { m: 1e9, mlr: 1e9, miliar: 1e9, milyar: 1e9, miliyar: 1e9, milyard: 1e9, jt: 1e6, jta: 1e6, juta: 1e6, rb: 1e3, ribu: 1e3, k: 1e3 };
export function parseUang(teks, dasar = 'jt') {
  const U = UANG[dasar]; const s = String(teks ?? '').replace(/\u00a0/g, ' ').replace(/[\u2212\u2013]/g, '-').trim().toLowerCase();
  if (!s) return { n: null };
  const x = /^(-?)\s*(rp\.?|idr)?\s*(-?)\s*(\d[\d.,]*?)\s*(m|mlr|miliar|milyar|miliyar|milyard|jt|jta|juta|rb|ribu|k)?\.?\s*(rupiah)?\s*(,-)?$/.exec(s);
  if (!x || (x[1] && x[3])) return { salah: 'format' };
  const rp = !!(x[2] || x[6] || x[7]), a = x[4], satuan = x[5] ? SATUAN[x[5]] : 0; let v, rupiah = false;
  if (/^[1-9]\d*(\.\d{3}){2,}(,\d+)?$/.test(a)) { v = Number(a.replace(/\./g, '').replace(',', '.')); rupiah = true; }
  else if (/^[1-9]\d*(,\d{3}){2,}(\.\d+)?$/.test(a)) { v = Number(a.replace(/,/g, '')); rupiah = true; }
  else if (/^[1-9]\d*\.\d{3}(,\d+)?$/.test(a)) { // satu titik ribuan: "1.000" bisa 1.000 juta, Rp1.000, atau 1 koma nol
    if (satuan === 1e9) return { salah: 'koma' }; // "1.250 M": maksudnya 1,25 M?
    if (!satuan && dasar === 'jt') return { salah: 'ambigu' };
    v = Number(a.replace('.', '').replace(',', '.')); rupiah = true;
  } else if (/^[1-9]\d*,\d\d0$/.test(a) && (satuan ? satuan !== 1e9 : dasar === 'jt')) return { salah: 'ambigu' }; // "1,000" gaya Inggris = seribu, gaya Indonesia = satu
  else if (/^(0|[1-9]\d*)([.,]\d+)?$/.test(a)) v = Number(a.replace(',', '.'));
  else return { salah: 'format' };
  let total;
  if (satuan) total = v * satuan;
  else if (rupiah || v >= U.rupiahMulai) total = v;
  else if (rp && v !== 0) return { salah: 'ambigu' }; // "Rp400", "400 rupiah", "400,-": 400 rupiah atau 400 juta?
  else if (v > U.maks) return { salah: 'ambigu' };
  else total = v * U.nilai;
  const n = Math.round((total / U.nilai) * 1000) / 1000;
  if (!isFinite(n) || n > U.maks) return { salah: 'besar' };
  if (n === 0 && total > 0) return { salah: 'kecil' };
  return { n: n && (x[1] || x[3]) ? -n : n };
}
// Kebalikannya: nilai tersimpan → tulisan yang tepat (tidak dibulatkan), untuk dicek mata sebelum disimpan.
export function bacaUang(n, dasar = 'jt') {
  const r = Math.round(n * UANG[dasar].nilai), a = Math.abs(r); const f = (v) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(v);
  return (r < 0 ? '−' : '') + 'Rp' + (a >= 1e9 && a % 1e7 === 0 ? f(a / 1e9) + ' miliar' : a >= 1e6 && a % 1e5 === 0 ? f(a / 1e6) + ' juta' : f(a));
}
