// Uji: setiap angka turunan harus cocok dengan angka yang tercetak di PDF sumber.
import assert from 'node:assert/strict';
import * as P from '../lib/plan.js';
import * as C from '../public/calc.js';
import { teamPlan } from '../lib/access.js';

const plan = teamPlan({});
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const r1 = (x) => Math.round(x * 10) / 10;

// 1. Tabel target mingguan per kanal [P] hlm 3
const weekly = {
  resto: [178.9, 184.6, 182.6, 190.2], nasibox: [62.2, 73.1, 68.5, 72.3], katering: [27.2, 50.0, 49.5, 57.1],
  event: [11.7, 23.1, 26.6, 30.4], bazar: [27.2, 30.8, 38.0, 41.8], keagenan: [19.4, 23.1, 30.4, 34.2],
};
for (const [ch, arr] of Object.entries(weekly)) arr.forEach((v, q) => ok(r1(P.QUARTER_TARGET[ch][q] / C.QUARTER_DAYS[q] * 7) === v, `mingguan ${ch} Q${q + 1}: ${P.QUARTER_TARGET[ch][q] / C.QUARTER_DAYS[q] * 7} vs ${v}`));
const sub = [147.8, 200.0, 213.0, 235.9], tot = [326.7, 384.6, 395.7, 426.1], har = [388.9, 461.5, 479.3, 509.8];
for (let q = 0; q < 4; q++) {
  ok(r1(C.quarterTarget(plan, q, 'baru') / C.QUARTER_DAYS[q] * 7) === sub[q], 'subtotal kanal baru Q' + (q + 1));
  ok(r1(C.quarterTarget(plan, q, 'total') / C.QUARTER_DAYS[q] * 7) === tot[q], 'total mingguan Q' + (q + 1));
  ok(r1(P.HARAPAN_QUARTER[q] / C.QUARTER_DAYS[q] * 7) === har[q], 'harapan mingguan Q' + (q + 1));
}
ok([4200, 5000, 5200, 5600].every((v, q) => Math.abs(C.quarterTarget(plan, q) - v) < 1e-6), 'total kuartal 4,2/5,0/5,2/5,6');
const annual = { resto: 9600, nasibox: 3600, katering: 2400, event: 1200, bazar: 1800, keagenan: 1400 };
for (const [ch, v] of Object.entries(annual)) ok(P.QUARTER_TARGET[ch].reduce((a, b) => a + b) === v, 'setahun ' + ch);
ok(Math.abs(C.targetRange(plan, 'total', 0, 364) - 20000) < 1e-6, 'setahun 20 M');
ok(Math.abs(C.targetRange(plan, 'total', 0, 364, 'harapan') - 24000) < 1e-6, 'harapan 24 M');

// 2. Kalender 52 minggu [P] hlm 10–11: target (jt, bulat) & kumulatif (M, 2 desimal)
assert.equal(C.WEEKS.length, 52);
let cum = 0;
for (const [wk, , tgt, kum] of P.WEEK_NOTES) {
  const t = C.weekTarget(plan, wk); cum += t;
  ok(Math.round(t) === tgt, `mg ${wk} target ${t} vs ${tgt}`);
  ok(Math.round(cum / 10) / 100 === kum, `mg ${wk} kumulatif ${cum} vs ${kum}`);
}
// Label tanggal beberapa minggu sesuai PDF
const lbl = { 1: '1–10 Jan', 2: '11–17 Jan', 13: '29 Mar–4 Apr', 26: '28 Jun–4 Jul', 30: '26 Jul–1 Agu', 39: '27 Sep–3 Okt', 48: '29 Nov–5 Des', 52: '27–31 Des' };
for (const [wk, s] of Object.entries(lbl)) ok(C.weekLabel(C.WEEKS[wk - 1]) === s, `label mg ${wk}: ${C.weekLabel(C.WEEKS[wk - 1])}`);
// 2027-01-11 harus Senin, 2027-12-26 Minggu
ok(new Date(Date.UTC(2027, 0, 11)).getUTCDay() === 1, '11 Jan 2027 Senin');
ok(new Date(Date.UTC(2027, 11, 26)).getUTCDay() === 0, '26 Des 2027 Minggu');
// Segmen: menutup 365 hari tanpa celah/tumpang
let d = 0; for (const s of C.SEGMENTS) { ok(s.a === d, 'segmen urut ' + s.id); d = s.b + 1; } ok(d === 365, 'segmen 365 hari');

// 3. Gate kumulatif = omset kumulatif sampai tanggal gate [B] hlm 14
for (const g of P.GATES) ok(Math.abs(C.targetRange(plan, 'total', 0, C.dayIndex(g.tanggal)) - g.kumulatif) < 0.5, 'gate ' + g.id);
ok(Math.abs(C.targetRange(plan, 'baru', 0, 89) - 1900) < 1e-6, 'gate 1 kanal baru 1,9 M');

// 4. Resto harian [P] hlm 4: rata-rata/hari 25,6 / 26,4 / 26,1 / 27,2
[25.6, 26.4, 26.1, 27.2].forEach((v, q) => ok(r1(P.QUARTER_TARGET.resto[q] / C.QUARTER_DAYS[q]) === v, 'resto/hari Q' + (q + 1)));
// Jum–Min/hari = (mingguan − 4×22) ÷ 3 → 30,3 / 32,2 / 31,5 / 34,1 (dibulatkan seperti PDF)
[30.3, 32.2, 31.5, 34.1].forEach((v, q) => ok(r1((P.QUARTER_TARGET.resto[q] / C.QUARTER_DAYS[q] * 7 - 88) / 3) === v, 'resto akhir pekan Q' + (q + 1)));

// 5. Contoh catch-up [P] hlm 4: target April ±1,65 M; s.d. 14 Apr masuk 700 jt → ±59 jt/hari → ±415 jt
const apr = C.monthTarget(plan, 3); ok(Math.round(apr / 10) / 100 === 1.65, 'target April ' + apr);
ok(Math.round((apr - 700) / 16) === 59 && Math.round((apr - 700) / 16 * 7) === 415, 'catch-up contoh April');

// 6. Target KPI omset Sales B2B Q1 128 · Q2 177 · Q3 183 · Q4 202, keagenan 19/23/30/34
const s4 = ['nasibox', 'katering', 'event', 'bazar'];
[128, 177, 183, 202].forEach((v, q) => ok(Math.round(C.quarterTarget(plan, q, s4) / C.QUARTER_DAYS[q] * 7) === v, 'sales B2B Q' + (q + 1)));
[19, 23, 30, 34].forEach((v, q) => ok(Math.round(C.quarterTarget(plan, q, 'keagenan') / C.QUARTER_DAYS[q] * 7) === v, 'keagenan Q' + (q + 1)));
[179, 185, 183, 190].forEach((v, q) => ok(Math.round(C.quarterTarget(plan, q, 'resto') / C.QUARTER_DAYS[q] * 7) === v, 'resto KPI Q' + (q + 1)));

// 7. Volume per minggu [P] hlm 3 (nasi box Rp30 rb/box)
[2074, 2436, 2283, 2409].forEach((v, q) => ok(Math.round(weekly.nasibox[q] * 1e6 / 30000) === v || Math.round(P.QUARTER_TARGET.nasibox[q] / C.QUARTER_DAYS[q] * 7 * 1e6 / 30000) === v, 'box/minggu Q' + (q + 1)));

// 8. Proforma owner [B] hlm 7: angka dihitung PERSIS dari persen (Brief mencetak versi dibulatkan)
const pf = P.PLAN_OWNER.proforma; const pb = pf.pembagian;
ok(pb.ditahan === 0.2 && pb.pemegang.length === 2 && Math.abs(pb.pemegang[0][1] + pb.pemegang[1][1] - 1) < 1e-9, 'pembagian 20% + 70/30');
for (let i = 0; i < 3; i++) {
  ok(Math.abs(pf.omset[i] * pf.hppPct[i] / 100 - pf.hpp[i]) < 1e-6, 'HPP proforma ' + i);
  ok(Math.abs(pf.omset[i] - pf.hpp[i] - pf.labaKotor[i]) < 1e-6, 'laba kotor ' + i);
  ok(Math.abs(pf.omset[i] * pf.opexPct[i] / 100 - pf.opex[i]) < 1e-6, 'opex ' + i);
  ok(Math.abs(pf.labaKotor[i] - pf.opex[i] - pf.laba[i]) < 1e-6, 'laba bersih ' + i);
  ok(Math.abs(pf.omset[i] * pf.labaPct[i] / 100 - pf.laba[i]) < 1e-6, 'laba % ' + i);
  ok(Math.abs(pf.laba[i] * pb.ditahan - pf.ditahan[i]) < 1e-6, 'laba ditahan ' + i);
  for (const [nm, porsi, nilai] of pb.pemegang) ok(Math.abs(pf.laba[i] * (1 - pb.ditahan) * porsi - nilai[i]) < 1e-6, 'dividen ' + nm + ' ' + i);
}
ok(pf.ditahan[1] === 480, 'laba ditahan realistis ±480 jt (Brief hlm 9)');
const sk = P.PLAN_OWNER.skenario;
[0, 1, 2].forEach((i) => ok(sk.kanal.reduce((s, r) => s + r[i + 1], 0) === sk.total[i], 'total skenario ' + i));

// 9. fmtPct tidak membulatkan ke atas
ok(C.fmtPct(99.96) === '99,9%', 'fmtPct 99,96'); ok(C.fmtPct(99.96, 0) === '99%', 'fmtPct 0 desimal');
ok(C.statusPct(99.96) === 'k' && C.statusPct(100) === 'h' && C.statusPct(89.99) === 'm', 'ambang status');

// 10. Catch-up tidak pernah di bawah target dasar (catch-up = target yang dinaikkan, [P] hlm 13)
{
  const st = { omset: {} };
  for (const sg of C.SEGMENTS.filter((x) => x.week <= 2)) st.omset[sg.id] = { v: Object.fromEntries(P.INPUTS.map((i) => [i.id, 500])) };
  const cu = C.catchUp(plan, st, 'total', 2); ok(cu.value >= cu.base - 1e-9 && cu.diAtasJalur === true, 'catch-up dibatasi target dasar saat di atas jalur');
  const st2 = { omset: {} };
  for (const sg of C.SEGMENTS.filter((x) => x.week <= 2)) st2.omset[sg.id] = { v: Object.fromEntries(P.INPUTS.map((i) => [i.id, 1])) };
  const cu2 = C.catchUp(plan, st2, 'total', 2); ok(cu2.value > cu2.base && !cu2.diAtasJalur, 'catch-up naik saat tertinggal');
}
// 11. KPI bahan ikut jumlah hari minggu; posisi kosong belum dinilai sebelum 31 Jan
{
  const bahan = P.DIVISIONS.flatMap((d) => d.kpi).find((k) => k.aturan.jenis === 'hari'); ok(!!bahan, 'ada KPI jenis hari');
  const w1 = C.WEEKS[0], w52 = C.WEEKS[51], w2 = C.WEEKS[1];
  ok(w1.days === 10 && w52.days === 5, 'mg 1 = 10 hari, mg 52 = 5 hari');
  ok(C.kpiStatus(bahan, 10, { days: 10 }) === 'h' && C.kpiStatus(bahan, 9, { days: 10 }) === 'k' && C.kpiStatus(bahan, 8, { days: 10 }) === 'm', 'bahan mg 1');
  ok(C.kpiStatus(bahan, 7, { days: 7 }) === 'h' && C.kpiStatus(bahan, 6, { days: 7 }) === 'k' && C.kpiStatus(bahan, 5, { days: 7 }) === 'm', 'bahan 7/7 · 6/7 · 5/7');
  ok(C.kpiStatus(bahan, 5, { days: 5 }) === 'h', 'bahan mg 52');
  const kosong = P.DIVISIONS.find((d) => d.id === 'hr').kpi.find((k) => k.id === 'kosong');
  const ctxW = (w) => ({ days: w.days, weekEnd: w.b });
  const w4 = C.WEEKS[3], w5 = C.WEEKS[4];
  ok(C.kpiStatus(kosong, 2, ctxW(w2)) === null && C.kpiStatus(kosong, 2, ctxW(w4)) === null, 'kosong belum dinilai s.d. 31 Jan (mg 4 berakhir ' + C.labelDay(w4.b) + ')');
  ok(C.kpiStatus(kosong, 2, ctxW(w5)) === 'm' && C.kpiStatus(kosong, 0, ctxW(w5)) === 'h', 'kosong dinilai mulai mg 5');
}
// 12. Pembulatan tampilan: target ke atas, persen biaya ke atas
ok(C.fmtJt(384.615, { up: true }) === 'Rp384,6 jt' && C.fmtJt(5181, { up: true }) === 'Rp5,19 M' && C.fmtJt(5181) === 'Rp5,18 M', 'fmtJt up hanya untuk miliar');
ok(C.fmtPctUp(64.01) === '64,1%' && C.fmtPctUp(64) === '64,0%', 'fmtPctUp');
// 13. Gate: syarat terstruktur, ambang sesuai dokumen
{
  const gs = Object.fromEntries(P.GATES.map((g) => [g.id, g.syarat]));
  ok(gs.g1[1].nilai === 1900 && gs.g2[1].nilai === 25 && gs.g2[2].nilai === 3000 && gs.g3[1].nilai === 64 && gs.final[1].nilai === 12, 'ambang gate');
  for (const g of P.GATES) ok(g.syarat[0].ukur === 'kumulatif' && g.syarat[0].nilai === g.kumulatif, 'syarat kumulatif ' + g.id);
}
// Isian uang: yang jelas dibaca tepat, yang bermakna ganda ditolak (bukan ditebak)
{
  const baca = (d, o) => { for (const [s, n] of o) { const r = C.parseUang(s, d); ok(!r.salah && r.n === n, `uang ${d} "${s}" → ${n}, dapat ${JSON.stringify(r)}`); } };
  const tolak = (d, o) => { for (const [s, w] of o) ok(C.parseUang(s, d).salah === w, `uang ${d} "${s}" harus ${w}, dapat ${JSON.stringify(C.parseUang(s, d))}`); };
  baca('jt', [['', null], ['  ', null], ['0', 0], ['Rp0', 0], ['1 M', 1000], ['1M', 1000], ['1 m', 1000], ['1,5 miliar', 1500], ['1.5 M', 1500], ['0.675 M', 675], ['0,675 M', 675], ['400 JT', 400], ['400jt', 400], ['Rp 400 juta', 400],
    ['500 rb', 0.5], ['1.250 jt', 1250], ['1.250,5 jt', 1250.5], ['1000', 1000], ['675,5', 675.5], ['675.5', 675.5], ['675,512', 675.512], ['100000', 100000], ['1000000000', 1000], ['1.000.000.000', 1000], ['1000.000.000', 1000], ['Rp1.000.000.000,-', 1000],
    ['Rp. 675.500.000,00', 675.5], ['1,000,000,000', 1000], ['675.512.345', 675.512], ['25.500.000', 25.5], ['-50', -50], ['-50 jt', -50], ['-Rp50 jt', -50], ['Rp-50.000.000', -50], ['\u221250', -50], ['1\u00a0M', 1000], ['1,250 M', 1250], ['0,500', 0.5], ['675,512', 675.512], ['400 juta rupiah', 400], ['400 jt.', 400], ['400.000.000 rupiah', 400], ['0 rupiah', 0], ['Rp 400 juta,-', 400], ['1 miliyar', 1000], ['\u201350 jt', -50], ['1.000.000.000 rupiah', 1000]]);
  tolak('jt', [['1.000', 'ambigu'], ['675.500', 'ambigu'], ['1000.000', 'ambigu'], ['1.250,5', 'ambigu'], ['1.250 M', 'koma'], ['1,000', 'ambigu'], ['1,250', 'ambigu'], ['1000,000', 'ambigu'], ['675,500', 'ambigu'], ['1,250 jt', 'ambigu'], ['01.000', 'format'], ['0.675.000.000', 'format'], ['0,0004', 'kecil'], ['(50 jt)', 'format'], ['1 rupiah rupiah', 'format'], ['Rp400', 'ambigu'], ['400 rupiah', 'ambigu'], ['1 rupiah', 'ambigu'], ['400,-', 'ambigu'], ['500000', 'ambigu'], ['101 M', 'besar'], ['1000 M', 'besar'], ['abc', 'format'], ['1 M 200 jt', 'format'], ['1.00.000', 'format'], ['--5', 'format'], ['-Rp-5', 'format'], ['M', 'format'], ['1 T', 'format'], ['Rp1.000.00', 'format'], ['1e3', 'format'], ['100 k k', 'format'], ['Rp', 'format'], [',5', 'format']]);
  baca('rb', [['105', 105], ['105 rb', 105], ['105.000', 105], ['105000', 105], ['Rp105.000', 105], ['13,5', 13.5], ['13.500', 13.5], ['1.500', 1.5], ['104,5', 104.5], ['0', 0], ['0,5 jt', 500], ['105,000', 105], ['105.000 rupiah', 105], ['105.000,-', 105], ['105 rb rupiah', 105], ['1,500', 1.5]]);
  tolak('rb', [['Rp105', 'ambigu'], ['500 rupiah', 'ambigu'], ['500,-', 'ambigu'], ['1 M', 'besar'], ['5 jt', 'besar'], ['1.000.000', 'besar'], ['x', 'format']]);
  for (const [n, d, w] of [[1000, 'jt', 'Rp1 miliar'], [1250.5, 'jt', 'Rp1.250,5 juta'], [1250, 'jt', 'Rp1,25 miliar'], [675.512, 'jt', 'Rp675.512.000'], [1234.568, 'jt', 'Rp1.234.568.000'], [1415, 'jt', 'Rp1.415 juta'], [675.5, 'jt', 'Rp675,5 juta'], [0.5, 'jt', 'Rp500.000'], [-50, 'jt', '−Rp50 juta'], [0, 'jt', 'Rp0'], [105, 'rb', 'Rp105.000'], [13.5, 'rb', 'Rp13.500']]) ok(C.bacaUang(n, d) === w, `baca ${n} ${d}: ${C.bacaUang(n, d)}`);
  // nilai tersimpan → tampil di kolom (koma desimal) → dibaca lagi harus sama persis
  for (let i = 0; i < 20000; i++) { const n = -Math.round(Math.random() * 1e8) / 1000; if (C.parseUang(String(n).replace('.', ','), 'jt').n !== (n || 0)) assert.fail('bolak-balik minus ' + n); }
  for (let i = 0; i < 20000; i++) { const n = Math.round(10 ** (Math.random() * 8 - 3) * 1000) / 1000; if (C.parseUang(String(n).replace('.', ','), 'jt').n !== n) assert.fail('bolak-balik jt ' + n); const m = Math.round(Math.random() * 999999) / 1000; if (C.parseUang(String(m).replace('.', ','), 'rb').n !== m) assert.fail('bolak-balik rb ' + m); }
  n++;
}
console.log(`plan.test: ${n} cek lolos`);
