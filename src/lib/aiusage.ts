// Pencatat pemakaian token Gemini. Rekap harian disimpan di database (koleksi/tab events) supaya tidak hilang saat server restart.
// Daftar panggilan terakhir hanya di memori server.
import { db } from '@/lib/db';
import { wibDay } from '@/lib/taskx';

const WS = '_ai'; // "folder" semu khusus rekap AI

export type Count = { calls: number; errors: number; input: number; output: number; think: number; total: number };
export type DayUsage = Count & { models: Record<string, Count>; features: Record<string, Count>; users: Record<string, Count> };
export type Call = { at: number; model: string; feature: string; user: string; input: number; output: number; think: number; total: number; ok: boolean; ms: number };

const g = globalThis as any;
const st: { recent: Call[]; queue: Promise<unknown> } = g.__ai || (g.__ai = { recent: [], queue: Promise.resolve() });

const zero = (): Count => ({ calls: 0, errors: 0, input: 0, output: 0, think: 0, total: 0 });
const blank = (): DayUsage => ({ ...zero(), models: {}, features: {}, users: {} });

export function sum(into: Count, c: Count) {
  for (const k of Object.keys(zero()) as (keyof Count)[]) into[k] += c[k] || 0;
  return into;
}

async function save(c: Call) {
  const day = wibDay(c.at);
  const id = `ai-${day}`;
  const found = (await db.listEvents(WS)).find((e) => e.id === id);
  const d: DayUsage = found ? { ...blank(), ...JSON.parse(found.data || '{}') } : blank();
  const one: Count = { calls: 1, errors: c.ok ? 0 : 1, input: c.input, output: c.output, think: c.think, total: c.total };
  sum(d, one);
  for (const [group, key] of [[d.models, c.model], [d.features, c.feature], [d.users, c.user]] as const) group[key] = sum(group[key] || zero(), one);
  const data = JSON.stringify(d);
  if (found) await db.updateEvent(id, { data });
  else await db.addEvent({ id, workspaceId: WS, taskId: '', userId: '', type: 'aiusage', text: day, data, createdAt: new Date(c.at).toISOString() });
}

// Gagal mencatat tidak boleh mengganggu fitur AI
export async function recordAi(c: Call) {
  st.recent.unshift(c);
  st.recent.length = Math.min(st.recent.length, 50);
  st.queue = st.queue.then(() => save(c)).catch((e) => console.error('[aiusage]', e)); // antre agar hitungan tidak saling menimpa
  await st.queue;
}

export async function aiReport(days = 30) {
  const since = wibDay(Date.now() - (days - 1) * 864e5);
  const rows = (await db.listEvents(WS))
    .filter((e) => e.type === 'aiusage' && e.text >= since)
    .map((e) => ({ day: e.text, usage: { ...blank(), ...JSON.parse(e.data || '{}') } as DayUsage }));
  return { today: wibDay(), rows, recent: st.recent };
}
