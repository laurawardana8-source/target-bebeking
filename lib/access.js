// Pemisahan dua lapis informasi (Brief hlm 13): sesi tim tidak pernah menerima data owner-only.
import * as P from './plan.js';
import { PANDUAN } from './panduan.js';

export const TEAM_SETTINGS = ['picSales', 'picKeagenan', 'batasCPL', 'agenAwal', 'tglReviewMaret', 'tglRaker2028', 'angkaDisahkan'];

function divisionsWithPic(settings) {
  return P.DIVISIONS.map((d) => ({ ...d, pic: d.picSetting && settings[d.picSetting] ? settings[d.picSetting] : d.pic }));
}
// Nama PIC dari Pengaturan menggantikan penanda di kanal & tugas juga.
function picText(t, settings) {
  let x = String(t || '');
  if (settings.picSales) x = x.replace(/\[?PIC Sales B2B\]?/g, settings.picSales).replace(/^Sales B2B(?=,|$)/, settings.picSales + ' (Sales B2B)');
  if (settings.picKeagenan) x = x.replace(/\[?PIC Keagenan\]?/g, settings.picKeagenan);
  return x;
}
const stripBrief = (src) => String(src || '').replace(/;?\s*Brief[^;]*/g, '').trim();
function tasksFor(list, settings, team) {
  return list.map((t) => {
    const o = { ...t, pic: picText(t.pic, settings) };
    if (t.id === 'rvMar' && settings.tglReviewMaret) o.due = settings.tglReviewMaret;
    if (t.id === 'm49' && settings.tglRaker2028) o.due = settings.tglRaker2028;
    if (team) o.sumber = stripBrief(t.sumber); // tim tidak melihat rujukan dokumen owner
    return o;
  });
}

export function teamPlan(settings = {}) {
  return {
    channels: P.CHANNELS.map((c) => ({ ...c, pic: picText(c.pic, settings) })), inputs: P.INPUTS, quarterTarget: P.QUARTER_TARGET, harapanQuarter: P.HARAPAN_QUARTER,
    gates: P.GATES, weekNotes: P.WEEK_NOTES, divisions: divisionsWithPic(settings), b2b: P.B2B_ACTIVITY,
    checklists: P.CHECKLISTS, checklistNames: P.CHECKLIST_NAMES, tasks: tasksFor(P.TASKS_TEAM, settings, true), panduan: PANDUAN,
  };
}

export function ownerPlan(settings = {}) {
  return { ...teamPlan(settings), tasks: [...tasksFor(P.TASKS_TEAM, settings, false), ...P.TASKS_OWNER.map((t) => ({ ...t, ownerOnly: true }))], owner: P.PLAN_OWNER };
}

export const OWNER_TASK_IDS = new Set(P.TASKS_OWNER.map((t) => t.id));

export function planFor(role, settings) { return role === 'owner' ? ownerPlan(settings) : teamPlan(settings); }

// Laporan keuangan bulanan (rupiah) hanya untuk owner; tim menerima persentasenya saja
// (Brief hlm 13: "HPP & laba bersih dalam persen" dibuka ke tim, "laba dalam rupiah" disimpan owner).
const r1 = (x) => Math.round(x * 10) / 10;
function financePct(fin) {
  const months = {};
  // Kumulatif tahun berjalan: hanya bulan yang pos-nya terisi ikut dijumlah (pembilang & penyebut sama).
  let omH = 0, hpp = 0, omL = 0, laba = 0; const bulanHpp = [], bulanLaba = [];
  for (const [m, row] of Object.entries(fin || {})) {
    const v = row.v || {}; const om = Number(v.omset);
    if (!om) continue;
    if (v.hpp != null) { omH += om; hpp += v.hpp; bulanHpp.push(Number(m)); }
    if (v.laba != null) { omL += om; laba += v.laba; bulanLaba.push(Number(m)); }
    months[m] = {
      // dibulatkan 1 desimal: tim cukup melihat persen, tidak perlu presisi yang bisa dipakai menghitung rupiah persis
      hppPct: v.hpp != null ? r1((v.hpp / om) * 100) : null,
      labaPct: v.laba != null ? r1((v.laba / om) * 100) : null,
    };
  }
  return { months, ytd: { hppPct: omH ? r1((hpp / omH) * 100) : null, labaPct: omL ? r1((laba / omL) * 100) : null, bulanHpp: bulanHpp.sort((a, b) => a - b), bulanLaba: bulanLaba.sort((a, b) => a - b) } };
}

export function stateFor(role, state) {
  const settings = {};
  for (const k of TEAM_SETTINGS) if (state.settings && state.settings[k] !== undefined) settings[k] = state.settings[k];
  const base = {
    omset: state.omset || {}, kpi: state.kpi || {}, cek: state.cek || {}, metrics: state.metrics || {},
    gates: state.gates || {}, keputusan: state.keputusan || {}, settings, updatedAt: state.updatedAt || null,
    financePct: financePct(state.finance),
  };
  if (role === 'owner') {
    return { ...base, settings: { ...(state.settings || {}) }, tasks: state.tasks || {}, customTasks: state.customTasks || [],
      finance: state.finance || {}, log: (state.log || []).slice(-300).reverse() };
  }
  const tasks = {};
  for (const [id, v] of Object.entries(state.tasks || {})) if (!OWNER_TASK_IDS.has(id)) tasks[id] = v;
  const custom = (state.customTasks || []).filter((t) => !t.ownerOnly);
  const customIds = new Set((state.customTasks || []).filter((t) => t.ownerOnly).map((t) => t.id));
  for (const id of customIds) delete tasks[id];
  // Catatan keputusan gate ditulis owner dan bisa memuat angka owner-only: tim hanya melihat keputusannya.
  const gates = {};
  for (const [id, g] of Object.entries(state.gates || {})) gates[id] = { keputusan: g.keputusan, by: g.by, at: g.at };
  return { ...base, gates, tasks, customTasks: custom, log: (state.log || []).filter((l) => !l.owner).slice(-300).reverse() };
}
