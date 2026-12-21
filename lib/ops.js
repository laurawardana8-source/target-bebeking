// Validasi & penerapan setiap perubahan data. Semua masukan dicek di server; yang tidak dikenal ditolak.
import * as P from './plan.js';
import { SEGMENTS, WEEKS, MON3, MONTH_START, dayIndex } from '../public/calc.js';
import { OWNER_TASK_IDS } from './access.js';

export class OpError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

const SEG = new Map(SEGMENTS.map((s) => [s.id, s]));
const INPUT_IDS = P.INPUTS.map((i) => i.id);
const TASK_TITLE = new Map([...P.TASKS_TEAM, ...P.TASKS_OWNER].map((t) => [t.id, t.judul]));
const STATUSES = { belum: 'Belum mulai', jalan: 'Berjalan', selesai: 'Selesai', hambat: 'Terhambat' };
const MAX_LOG = 1500;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function str(x, max, name) {
  if (x === undefined || x === null) return '';
  if (typeof x !== 'string') throw new OpError(`${name} harus teks`);
  const s = x.trim(); if (s.length > max) throw new OpError(`${name} terlalu panjang (maks ${max} karakter)`);
  return s;
}
// Angka: number, atau teks seperti "25", "25,5", "25.5". Ditolak: pemisah ribuan ("1.420", "1.250,5"),
// notasi lain ("1e3", "0x10"), dan teks kosong berisi spasi.
export function parseAngka(x) {
  if (typeof x === 'number') return isFinite(x) ? x : NaN;
  if (typeof x !== 'string') return NaN;
  const s = x.trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{1,3}(,\d{3}){2,}$/.test(s)) return NaN; // pola ribuan → ambigu
  if (!/^-?\d+([.,]\d+)?$/.test(s)) return NaN;
  return Number(s.replace(',', '.'));
}
function num(x, name, { min = 0, max = 1e6 } = {}) {
  if (x === undefined || x === null || x === '') return null;
  const n = parseAngka(x);
  if (!isFinite(n)) throw new OpError(`${name}: angka tidak valid (pakai koma untuk desimal, tanpa pemisah ribuan)`);
  if (n < min || n > max) throw new OpError(`${name} di luar batas wajar (${min}–${max})`);
  return Math.round(n * 1000) / 1000;
}
function date(x, name) {
  const s = str(x, 10, name); if (!s) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!d || d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new OpError(`${name} harus tanggal yang valid`);
  return s;
}
function week(x) { const n = Number(x); if (!Number.isInteger(n) || n < 1 || n > 52) throw new OpError('Minggu harus 1–52'); return n; }
// Laporan untuk minggu yang belum dimulai ditolak (mencegah salah minggu dari tab yang lama terbuka).
function started(w, who) { if (who && who.today && dayIndex(who.today) < WEEKS[w - 1].a) throw new OpError(`Minggu ${w} belum dimulai, belum bisa diisi.`); }
function division(id) { const d = P.DIVISIONS.find((x) => x.id === id); if (!d) throw new OpError('Divisi tidak dikenal'); return d; }
const fmt = (n) => String(n).replace('.', ',');
function segLabel(s) { const d = (i) => i - MONTH_START[s.m] + 1; return `mg ${s.week} (${d(s.a) === d(s.b) ? d(s.a) : d(s.a) + '–' + d(s.b)} ${MON3[s.m]})`; }
// Cegah menimpa isian orang lain: klien mengirim `base` = waktu simpan terakhir yang ia lihat.
function checkBase(op, cur, what) {
  if (op.base === undefined) return;
  const now = cur ? cur.at : null;
  if ((op.base || null) !== now) throw new OpError(`${what} baru saja disimpan oleh ${cur ? cur.by : 'orang lain'}. Data terbaru sudah dimuat; periksa lalu simpan lagi.`, 409);
}

export function emptyState() {
  return { v: 1, omset: {}, kpi: {}, cek: {}, tasks: {}, customTasks: [], settings: {}, metrics: {}, gates: {}, finance: {}, keputusan: {}, log: [] };
}

// Mengembalikan ringkasan untuk log. Mengubah `state` di tempat.
function applyOne(state, op, who) {
  if (!op || typeof op !== 'object') throw new OpError('Perubahan tidak valid');
  const stamp = { by: who.name, role: who.role, at: who.at };
  const isOwner = who.role === 'owner';
  const needOwner = () => { if (!isOwner) throw new OpError('Hanya owner yang boleh mengubah ini', 403); };
  switch (op.t) {
    case 'omset': {
      const s = typeof op.seg === 'string' && SEG.get(op.seg); if (!s) throw new OpError('Periode omset tidak dikenal');
      const cur = state.omset[op.seg] || null; checkBase(op, cur, 'Omset periode ini');
      const v = {}; const filled = [];
      for (const i of P.INPUTS) { const n = num(op.v && op.v[i.id], i.nama, { max: 100000 }); if (n !== null) { v[i.id] = n; filled.push(i.id); } }
      if (!filled.length) {
        delete state.omset[op.seg];
        return { ref: 'omset ' + segLabel(s), ringkas: cur ? 'Omset dikosongkan (sebelumnya total ' + fmt(INPUT_IDS.reduce((a, k) => a + (Number(cur.v[k]) || 0), 0)) + ' jt)' : 'Omset dikosongkan' };
      }
      if (filled.length !== INPUT_IDS.length) throw new OpError('Isi semua kolom kanal (ketik 0 kalau memang tidak ada omset), supaya kanal yang belum melapor tidak terhitung nol.');
      if (who.today && dayIndex(who.today) < s.a) throw new OpError('Periode ini belum dimulai, belum bisa diisi.');
      state.omset[op.seg] = { v, catatan: str(op.catatan, 500, 'Catatan'), ...stamp };
      const ubah = cur ? P.INPUTS.filter((i) => Number(cur.v[i.id]) !== v[i.id]).map((i) => `${i.nama} ${cur.v[i.id] === undefined ? '—' : fmt(cur.v[i.id])} → ${fmt(v[i.id])}`) : [];
      const tot = INPUT_IDS.reduce((a, k) => a + v[k], 0);
      return { ref: 'omset ' + segLabel(s), ringkas: cur ? (ubah.length ? 'Omset diubah: ' + ubah.join('; ') : 'Omset disimpan ulang (tanpa perubahan angka)') : `Omset diisi: total ${fmt(Math.round(tot * 10) / 10)} jt` };
    }
    case 'kpi': {
      const w = week(op.week); started(w, who); const d = division(op.div); const key = `${w}|${d.id}`;
      const cur = state.kpi[key] || null; checkBase(op, cur, `Laporan ${d.nama} minggu ${w}`);
      const src = op.v && typeof op.v === 'object' ? op.v : {};
      const v = {};
      for (const k of d.kpi) {
        const x = has(src, k.id) ? src[k.id] : undefined; const r = k.aturan;
        if (r.jenis === 'omset') continue;
        if (r.jenis === 'pilih') { if (x === undefined || x === null || x === '') continue; if (!r.opsi.some((o) => o[0] === x)) throw new OpError(`Pilihan ${k.nama} tidak dikenal`); v[k.id] = x; continue; }
        if (r.jenis === 'b2b3') {
          if (!x || typeof x !== 'object') continue;
          const o = {};
          for (const f of ['kunjungan', 'sampel', 'penawaran', 'closing', 'repeat']) { const n = num(has(x, f) ? x[f] : undefined, f, { max: 10000 }); if (n !== null) o[f] = n; }
          const fu = num(has(x, 'followup') ? x.followup : undefined, 'Follow-up ≤3 hari', { max: 100 }); if (fu !== null) o.followup = fu;
          if (Object.keys(o).length) v[k.id] = o; continue;
        }
        const max = r.jenis === 'hari' ? WEEKS[w - 1].days : r.maks ?? 1e6;
        const n = num(x, k.nama, { max }); if (n !== null) v[k.id] = n;
      }
      const rencana = op.rencana && typeof op.rencana === 'object' ? op.rencana : {};
      state.kpi[key] = {
        v, ...stamp,
        berhasil: str(op.berhasil, 500, 'Yang berhasil'), kendala: str(op.kendala, 500, 'Kendala'),
        langkah: str(op.langkah, 300, 'Langkah mengejar'),
        rencana: { apa: str(rencana.apa, 300, 'Rencana: apa'), siapa: str(rencana.siapa, 100, 'Rencana: siapa'), selesai: date(rencana.selesai, 'Rencana: selesai') },
        prioritas: Array.isArray(op.prioritas) ? op.prioritas.slice(0, 3).map((p, i) => str(p, 200, `Prioritas ${i + 1}`)) : [],
      };
      return { ref: `KPI mg ${w} ${d.nama}`, ringkas: cur ? 'Laporan KPI diubah' : 'Laporan KPI disimpan' };
    }
    case 'cek': {
      const w = week(op.week); started(w, who); const div = String(op.div || '');
      if (!has(P.CHECKLISTS, div)) throw new OpError('Checklist tidak dikenal');
      if (div === 'owner') needOwner();
      const list = P.CHECKLISTS[div];
      const i = Number(op.i); if (!Number.isInteger(i) || i < 0 || i >= list.length) throw new OpError('Butir checklist tidak dikenal');
      const key = `${w}|${div}`; state.cek[key] = state.cek[key] || {};
      if (op.done) state.cek[key][i] = { ...stamp }; else delete state.cek[key][i];
      return { ref: `checklist mg ${w} ${P.DIVISIONS.find((d) => d.id === div)?.nama || P.CHECKLIST_NAMES[div] || div}`, ringkas: `${op.done ? 'Centang' : 'Batal centang'}: ${list[i][1].slice(0, 60)}`, owner: div === 'owner' };
    }
    case 'task': {
      const id = String(op.id || '');
      const custom = state.customTasks.find((t) => t.id === id);
      const ownerTask = OWNER_TASK_IDS.has(id) || (custom && custom.ownerOnly);
      if (!TASK_TITLE.has(id) && !custom) throw new OpError('Tugas tidak dikenal');
      if (ownerTask) needOwner();
      // Hanya kolom yang dikirim yang diubah, supaya isian orang lain tidak tertimpa.
      const prev = state.tasks[id] || { status: 'belum', catatan: '', pic: '' };
      const next = { ...prev };
      const ubah = [];
      if (op.status !== undefined) { if (!has(STATUSES, op.status)) throw new OpError('Status tugas tidak dikenal'); if (op.status !== prev.status) ubah.push(`Status ${STATUSES[prev.status] || prev.status} → ${STATUSES[op.status]}`); next.status = op.status; }
      if (op.catatan !== undefined) { const c = str(op.catatan, 500, 'Catatan'); if (c !== (prev.catatan || '')) ubah.push('Catatan: ' + (c ? c.slice(0, 80) : '(dihapus)')); next.catatan = c; }
      if (op.pic !== undefined) { const p = str(op.pic, 80, 'PIC'); if (p !== (prev.pic || '')) ubah.push(`PIC → ${p || '(kosong)'}`); next.pic = p; }
      if (!ubah.length) return { ref: 'tugas ' + (custom ? custom.judul : TASK_TITLE.get(id)).slice(0, 70), ringkas: 'Tidak ada perubahan', owner: !!ownerTask, noop: true };
      state.tasks[id] = { ...next, ...stamp };
      return { ref: 'tugas ' + (custom ? custom.judul : TASK_TITLE.get(id)).slice(0, 70), ringkas: ubah.join(' · '), owner: !!ownerTask };
    }
    case 'taskAdd': {
      const ownerOnly = !!op.ownerOnly; if (ownerOnly) needOwner();
      const judul = str(op.judul, 200, 'Judul'); if (!judul) throw new OpError('Judul tugas wajib diisi');
      if (state.customTasks.length >= 500) throw new OpError('Jumlah tugas tambahan sudah 500');
      const id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      state.customTasks.push({ id, judul, pic: str(op.pic, 80, 'PIC'), due: date(op.due, 'Tenggat'), grup: str(op.grup, 60, 'Kelompok') || 'Tugas tambahan', ownerOnly, sumber: 'Ditambahkan ' + who.name, ...stamp });
      return { ref: 'tugas ' + judul.slice(0, 70), ringkas: 'Tugas ditambah', owner: ownerOnly };
    }
    case 'taskDel': {
      needOwner();
      const i = state.customTasks.findIndex((t) => t.id === op.id);
      if (i < 0) throw new OpError('Hanya tugas tambahan yang bisa dihapus');
      const [t] = state.customTasks.splice(i, 1); delete state.tasks[t.id];
      return { ref: 'tugas ' + t.judul.slice(0, 70), ringkas: 'Tugas dihapus', owner: !!t.ownerOnly };
    }
    case 'keputusan': {
      const w = week(op.week); started(w, who); const teks = str(op.teks, 2000, 'Keputusan minggu ini');
      checkBase(op, state.keputusan[w] || null, `Keputusan minggu ${w}`);
      if (!teks) delete state.keputusan[w]; else state.keputusan[w] = { teks, ...stamp };
      return { ref: `review mg ${w}`, ringkas: teks ? 'Keputusan minggu ini dicatat' : 'Keputusan minggu ini dikosongkan' };
    }
    case 'setting': {
      needOwner();
      const k = op.key; let val;
      if (k === 'picSales' || k === 'picKeagenan') val = str(op.value, 80, 'Nama PIC');
      else if (k === 'batasCPL') val = num(op.value, 'Batas biaya per lead', { max: 100000 });
      else if (k === 'agenAwal') val = num(op.value, 'Angka awal agen aktif', { max: 100000 });
      else if (k === 'tglReviewMaret' || k === 'tglRaker2028' || k === 'angkaDisahkan') val = date(op.value, 'Tanggal');
      else throw new OpError('Pengaturan tidak dikenal');
      const before = state.settings[k];
      if (val === null || val === '') delete state.settings[k]; else state.settings[k] = val;
      return { ref: `pengaturan ${k}`, ringkas: `Pengaturan diubah: ${before === undefined ? '(kosong)' : before} → ${val === null || val === '' ? '(kosong)' : val}` };
    }
    case 'metric': {
      const k = op.key;
      if (k === 'klienRepeat') { const n = num(op.value, 'Klien B2B repeat', { max: 10000 }); if (n === null) delete state.metrics.klienRepeat; else state.metrics.klienRepeat = { v: n, ...stamp }; }
      else if (k === 'ujiKapasitas') {
        const v = String(op.value || ''); if (!['', 'lolos', 'gagal'].includes(v)) throw new OpError('Hasil uji kapasitas tidak dikenal');
        if (!v) delete state.metrics.ujiKapasitas; else state.metrics.ujiKapasitas = { v, tanggal: date(op.tanggal, 'Tanggal uji'), catatan: str(op.catatan, 300, 'Catatan'), ...stamp };
      } else throw new OpError('Metrik tidak dikenal');
      return { ref: `metrik ${k}`, ringkas: 'Metrik diperbarui' };
    }
    case 'fin': {
      needOwner();
      const m = Number(op.month); if (!Number.isInteger(m) || m < 1 || m > 12) throw new OpError('Bulan harus 1–12');
      const v = {}; for (const f of ['omset', 'hpp', 'opex', 'laba']) { const n = num(op.v && op.v[f], f, { min: f === 'laba' ? -100000 : 0, max: 100000 }); if (n !== null) v[f] = n; }
      if (v.omset === undefined) { delete state.finance[m]; return { ref: `keuangan ${m}`, ringkas: 'Laporan keuangan bulan dikosongkan', owner: true }; }
      if (v.omset <= 0) throw new OpError('Omset bulan itu harus lebih dari 0');
      if (v.hpp !== undefined && v.hpp > v.omset) throw new OpError('HPP lebih besar dari omset: periksa angkanya (isi dalam juta rupiah, tanpa pemisah ribuan).');
      state.finance[m] = { v, ...stamp };
      return { ref: `keuangan ${m}`, ringkas: 'Laporan keuangan bulan disimpan', owner: true };
    }
    case 'gate': {
      needOwner();
      const g = P.GATES.find((x) => x.id === op.id); if (!g) throw new OpError('Gate tidak dikenal');
      const kep = String(op.keputusan || ''); if (!['', 'lanjut', 'percepat', 'rem'].includes(kep)) throw new OpError('Keputusan gate tidak dikenal');
      if (!kep) delete state.gates[g.id]; else state.gates[g.id] = { keputusan: kep, catatan: str(op.catatan, 500, 'Catatan'), ...stamp };
      return { ref: `gate ${g.nama}`, ringkas: 'Keputusan gate: ' + (kep || 'dikosongkan') };
    }
    default: throw new OpError('Jenis perubahan tidak dikenal');
  }
}

// who: { name, role, at, today? } — today (YYYY-MM-DD WIB) dipakai untuk menolak periode yang belum dimulai.
export function applyOps(state, ops, who) {
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > 60) throw new OpError('Daftar perubahan tidak valid');
  for (const k of Object.keys(emptyState())) if (state[k] === undefined) state[k] = emptyState()[k];
  for (const op of ops) {
    const res = applyOne(state, op, who);
    if (res.noop) continue; // tidak ada yang berubah: riwayat tidak diisi
    state.log.push({ at: who.at, by: who.name, role: who.role, t: op.t, ref: res.ref, ringkas: res.ringkas, owner: !!res.owner || op.t === 'fin' });
  }
  if (state.log.length > MAX_LOG) state.log = state.log.slice(-MAX_LOG);
  state.updatedAt = who.at;
  return state;
}
