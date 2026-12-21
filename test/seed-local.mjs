// Mengisi data CONTOH ke penyimpanan lokal (.local/data.json) untuk menguji tampilan. Tidak dipakai di produksi.
import { writeFileSync, mkdirSync } from 'node:fs';
import { emptyState, applyOps } from '../lib/ops.js';
import { SEGMENTS } from '../public/calc.js';
import { QUARTER_TARGET } from '../lib/plan.js';
import { QUARTER_DAYS, quarterOfDay } from '../public/calc.js';

let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const st = emptyState(); const who = (name, role = 'tim') => ({ name, role, at: '2027-04-18T10:00:00.000Z' });
const ops = [];
for (const s of SEGMENTS.filter((x) => x.week <= 15)) {
  const q = quarterOfDay(s.a); const f = (ch) => (QUARTER_TARGET[ch][q] / QUARTER_DAYS[q]) * s.days;
  const k = 0.82 + rnd() * 0.3;
  const resto = f('resto') * k;
  ops.push({ t: 'omset', seg: s.id, v: { dinein: +(resto * 0.6).toFixed(1), takeaway: +(resto * 0.25).toFixed(1), ojol: +(resto * 0.15).toFixed(1), nasibox: +(f('nasibox') * (0.7 + rnd() * 0.4)).toFixed(1), katering: +(f('katering') * (0.5 + rnd() * 0.6)).toFixed(1), event: +(f('event') * rnd()).toFixed(1), bazar: +(f('bazar') * (0.6 + rnd() * 0.5)).toFixed(1), keagenan: +(f('keagenan') * (0.6 + rnd() * 0.5)).toFixed(1) } });
}
applyOps(st, ops, who('Hilmi'));
for (let w = 1; w <= 15; w++) {
  applyOps(st, [
    { t: 'kpi', week: w, div: 'outlet', v: { weekday: 19 + rnd() * 5, bill: 100 + rnd() * 9, saji: 10 + rnd() * 5 } },
    { t: 'kpi', week: w, div: 'dapur', v: { bahan: 6 + Math.round(rnd()), waste: 1.5 + rnd() * 2, h3: 92 + Math.round(rnd() * 8), tepat: 96 + Math.round(rnd() * 4) } },
    { t: 'kpi', week: w, div: 'marketing', v: { wa: Math.round(95 + rnd() * 40), lead: Math.round(10 + rnd() * 8), konten: 3 + Math.round(rnd()), cpl: 8 + rnd() * 6 } },
    { t: 'kpi', week: w, div: 'sales', v: { aktivitas: { kunjungan: 5 + Math.round(rnd() * 3), sampel: 8 + Math.round(rnd() * 4), penawaran: 3 + Math.round(rnd() * 2), followup: 100, closing: 1, repeat: 5 }, dp: 100 }, rencana: w >= 14 ? { apa: 'Tambah kunjungan ke instansi', siapa: 'Rina', selesai: '2027-04-25' } : undefined, kendala: w === 15 ? 'Armada antar kurang saat Sabtu' : '' },
    { t: 'kpi', week: w, div: 'finance', v: { laporan: 'h', rasio: 63 + rnd() * 4, piutang: Math.round(rnd()), kas: 1.8 + rnd() * 0.5 } },
    { t: 'kpi', week: w, div: 'hr', v: { laporanpic: Math.round(rnd()), absen: Math.round(2 + rnd() * 4), training: 'h', kosong: w > 4 ? 0 : 1 } },
  ].filter((o) => !(w === 15 && o.div === 'hr')), who('PIC'));
}
applyOps(st, [{ t: 'task', id: 'prep1', status: 'selesai' }, { t: 'task', id: 'prep2', status: 'selesai' }, { t: 'task', id: 'prep3', status: 'jalan', catatan: 'Scorecard sudah, grup belum' }, { t: 'task', id: 'm08', status: 'selesai' }, { t: 'task', id: 'm03', status: 'hambat', catatan: 'Harga ayam naik, menunggu supplier' }], who('Riyanti'));
applyOps(st, [{ t: 'fin', month: 1, v: { omset: 1420, hpp: 925, opex: 360, laba: 135 } }, { t: 'fin', month: 2, v: { omset: 1310, hpp: 840, opex: 350, laba: 120 } }, { t: 'fin', month: 3, v: { omset: 1450, hpp: 925, opex: 370, laba: 155 } }, { t: 'setting', key: 'picSales', value: 'Rina' }, { t: 'setting', key: 'batasCPL', value: 12 }, { t: 'metric', key: 'klienRepeat', value: 9 }, { t: 'gate', id: 'g1', keputusan: 'lanjut', catatan: 'Kanal baru di atas 1,3 M' }], who('Ghiyats', 'owner'));
applyOps(st, [{ t: 'keputusan', week: 15, teks: 'Sales tambah 2 kunjungan instansi; Gunardi cari armada cadangan Sabtu.' }], who('Riyanti'));
applyOps(st, [{ t: 'metric', key: 'ujiKapasitas', value: 'lolos', tanggal: '2027-02-27', catatan: '412 box dalam 1 hari' }], who('Saep'));
mkdirSync(new URL('../.local/', import.meta.url), { recursive: true });
writeFileSync(new URL('../.local/data.json', import.meta.url), JSON.stringify(st));
console.log('seed ok', Object.keys(st.omset).length, 'periode omset,', Object.keys(st.kpi).length, 'laporan KPI');
