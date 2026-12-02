// Pembantu murni untuk Goals Tracker, Habit Tracker, Task Dependency, dan Smart Scheduling.
// Semua data disimpan sebagai event (tabel "events") sehingga tidak perlu kolom/tab baru di database.
//   goal     : text = judul, data = JSON {target,current,unit,due,taskIds}
//   habit    : text = nama,  data = JSON {emoji}           (pribadi, userId = pemilik)
//   habitlog : text = id habit, data = 'YYYY-MM-DD'         (centang harian, userId = pemilik)
//   dep      : text = id tugas, data = JSON [id prasyarat]  (tugas ini baru bisa jalan setelah prasyarat selesai)
import type { Ev } from './types';
import { addDays } from './taskx';

export type PT = { id: string; title: string; status: string; priority: string; due: string; start: string; assignee: string; checklist?: string };
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const safe = (s?: string): any => { try { return JSON.parse(s || '{}'); } catch { return {}; } };

// ---------------- Goals ----------------
export type Goal = { id: string; title: string; userId: string; createdAt: string; target: number; current: number; unit: string; due: string; taskIds: string[] };
export function parseGoals(evs: Ev[]): Goal[] {
  return evs.filter((e) => e.type === 'goal').map((e) => {
    const d = safe(e.data);
    return {
      id: e.id, title: e.text, userId: e.userId, createdAt: e.createdAt,
      target: Math.max(1, Number(d.target) || 1), current: Math.max(0, Number(d.current) || 0),
      unit: String(d.unit || '').slice(0, 20), due: DAY_RE.test(d.due || '') ? d.due : '',
      taskIds: Array.isArray(d.taskIds) ? d.taskIds.map(String) : [],
    };
  }).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export type GoalState = 'done' | 'late' | 'behind' | 'ontrack' | 'open';
export function goalProgress(g: Goal, tasks: PT[], today: string) {
  let cur = g.current; let target = g.target; const linked = g.taskIds.length > 0;
  if (linked) {
    const ts = g.taskIds.map((id) => tasks.find((t) => t.id === id)).filter(Boolean) as PT[];
    cur = ts.filter((t) => t.status === 'done').length; target = Math.max(1, ts.length);
  }
  const pct = Math.min(100, Math.round((cur / target) * 100));
  const daysLeft = g.due ? dayDiff(today, g.due) : null;
  let state: GoalState = 'open';
  if (pct >= 100) state = 'done';
  else if (g.due) {
    if (daysLeft! < 0) state = 'late';
    else {
      const start = g.createdAt.slice(0, 10); const span = Math.max(1, dayDiff(start, g.due));
      const expected = Math.min(100, Math.max(0, (dayDiff(start, today) / span) * 100));
      state = pct + 15 < expected ? 'behind' : 'ontrack';
    }
  }
  return { cur, target, pct, daysLeft, state, linked };
}

// ---------------- Habits ----------------
export type Habit = { id: string; name: string; emoji: string; createdAt: string };
export const parseHabits = (evs: Ev[], me: string): Habit[] =>
  evs.filter((e) => e.type === 'habit' && e.userId === me).map((e) => ({ id: e.id, name: e.text, emoji: String(safe(e.data).emoji || '✅'), createdAt: e.createdAt })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const habitDays = (evs: Ev[], habitId: string, me: string) => new Set(evs.filter((e) => e.type === 'habitlog' && e.userId === me && e.text === habitId).map((e) => e.data));
export function habitStreak(days: Set<string>, today: string) {
  let cur = 0; let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) { cur++; d = addDays(d, -1); }
  const sorted = [...days].filter((x) => DAY_RE.test(x)).sort(); let best = 0; let run = 0; let prev = '';
  for (const x of sorted) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { cur, best };
}

// ---------------- Dependencies ----------------
export const parseDeps = (evs: Ev[]): Map<string, string[]> => {
  const m = new Map<string, string[]>();
  for (const e of evs) if (e.type === 'dep') { const a = safe(e.data); if (Array.isArray(a) && a.length) m.set(e.text, a.map(String)); }
  return m;
};
// Apakah menambah "taskId butuh prereqId" membuat lingkaran? (prereq sudah bergantung ke taskId secara langsung/tidak langsung)
export function wouldCycle(deps: Map<string, string[]>, taskId: string, prereqId: string): boolean {
  if (taskId === prereqId) return true;
  const seen = new Set<string>(); const stack = [prereqId];
  while (stack.length) { const x = stack.pop()!; if (x === taskId) return true; if (seen.has(x)) continue; seen.add(x); stack.push(...(deps.get(x) || [])); }
  return false;
}
export type DepNode = { t: PT; blockers: PT[]; doneReqs: PT[]; blocks: PT[]; level: number; linked: boolean };
// Susun tugas aktif menjadi tahap pengerjaan. level 0 = bisa dikerjakan sekarang.
export function buildDepGraph(tasks: PT[], deps: Map<string, string[]>): DepNode[] {
  const byId = new Map(tasks.map((t) => [t.id, t])); const active = tasks.filter((t) => t.status !== 'done');
  const blockersOf = (t: PT) => (deps.get(t.id) || []).map((id) => byId.get(id)).filter((x): x is PT => !!x);
  const memo = new Map<string, number>();
  const lvl = (t: PT, seen: Set<string>): number => {
    if (memo.has(t.id)) return memo.get(t.id)!;
    if (seen.has(t.id)) return 0; seen.add(t.id);
    const bs = blockersOf(t).filter((b) => b.status !== 'done');
    const v = bs.length ? 1 + Math.max(...bs.map((b) => lvl(b, seen))) : 0;
    seen.delete(t.id); memo.set(t.id, v); return v;
  };
  return active.map((t) => {
    const all = blockersOf(t);
    const blocks = active.filter((o) => (deps.get(o.id) || []).includes(t.id));
    const blockers = all.filter((b) => b.status !== 'done');
    return { t, blockers, doneReqs: all.filter((b) => b.status === 'done'), blocks, level: lvl(t, new Set()), linked: all.length > 0 || blocks.length > 0 };
  });
}

// ---------------- Smart Scheduling ----------------
export type Group = 'late' | 'today' | 'tomorrow' | 'week' | 'later' | 'nodate' | 'waiting' | 'notyet';
export type Item = { t: PT; score: number; reasons: string[]; group: Group; blockers: PT[]; actionable: boolean };
const PW: Record<string, number> = { high: 30, med: 18, low: 8 };
export const EST: Record<string, number> = { high: 90, med: 60, low: 30 }; // perkiraan durasi (menit)
export function scheduleItems(tasks: PT[], deps: Map<string, string[]>, today: string): Item[] {
  const nodes = buildDepGraph(tasks, deps);
  return nodes.map(({ t, blockers, blocks }) => {
    const reasons: string[] = []; let score = PW[t.priority] ?? 18;
    if (t.priority === 'high') reasons.push('Prioritas tinggi');
    let group: Group = 'nodate';
    if (t.due) {
      const dd = dayDiff(today, t.due);
      if (dd < 0) { score += 50 + Math.min(10, -dd) * 2; reasons.unshift(`Terlambat ${-dd} hari`); group = 'late'; }
      else if (dd === 0) { score += 40; reasons.unshift('Tenggat hari ini'); group = 'today'; }
      else if (dd === 1) { score += 30; reasons.unshift('Tenggat besok'); group = 'tomorrow'; }
      else if (dd <= 7) { score += dd <= 3 ? 22 : 14; reasons.unshift(`Tenggat ${dd} hari lagi`); group = 'week'; }
      else { score += 4; group = 'later'; }
    }
    if (t.status === 'doing') { score += 8; reasons.push('Sedang dikerjakan'); }
    if (blocks.length) { score += Math.min(12, blocks.length * 4); reasons.push(`Membuka ${blocks.length} tugas lain`); }
    const notYet = !!t.start && t.start > today && group !== 'late' && group !== 'today';
    let actionable = true;
    if (blockers.length) { actionable = false; group = 'waiting'; score -= 100; reasons.length = 0; reasons.push(`Menunggu ${blockers.length} tugas lain`); }
    else if (notYet) { actionable = false; group = 'notyet'; score -= 60; reasons.length = 0; reasons.push(`Mulai ${t.start}`); }
    return { t, score, reasons, group, blockers, actionable };
  }).sort((a, b) => b.score - a.score || (a.t.due || '9').localeCompare(b.t.due || '9'));
}
export type Block = { t: PT; from: number; to: number };
// Susun blok waktu 09:00–17:00 (istirahat 12:00–13:00). nowMin = menit sejak 00:00 (waktu lokal).
export function planDay(items: Item[], nowMin: number, max = 6): { blocks: Block[]; tomorrow: boolean } {
  const START = 540; const END = 1020; let tomorrow = false;
  let cur = Math.max(START, Math.ceil(nowMin / 15) * 15);
  if (cur >= END - 30) { cur = START; tomorrow = true; }
  const blocks: Block[] = [];
  for (const it of items.filter((i) => i.actionable)) {
    if (blocks.length >= max) break;
    if (cur >= 720 && cur < 780) cur = 780;
    let dur = EST[it.t.priority] ?? 60;
    if (cur < 720 && cur + dur > 720) dur = Math.max(30, 720 - cur); // jangan menabrak istirahat siang
    if (cur + dur > END) dur = END - cur;
    if (dur < 30) break;
    blocks.push({ t: it.t, from: cur, to: cur + dur }); cur += dur + 10;
  }
  return { blocks, tomorrow };
}
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
