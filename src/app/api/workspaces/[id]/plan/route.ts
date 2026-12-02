import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { nanoid } from 'nanoid';
import { logEv } from '@/lib/log';
import { emit } from '@/lib/bus';
import { addDays, wibDay } from '@/lib/taskx';
import { DAY_RE, parseDeps, wouldCycle } from '@/lib/planx';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };
const safe = (s?: string): any => { try { return JSON.parse(s || '{}'); } catch { return {}; } };
const quiet = (wid: string, u: string, type: string, text: string, data: string) => db.addEvent({ id: nanoid(), workspaceId: wid, taskId: '', userId: u, type, text, data, createdAt: new Date().toISOString() });
const num = (v: unknown, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

// Goals Tracker, Habit Tracker, dan Task Dependency. Semua disimpan sebagai event di folder (workspace) ini.
// op: goal.add | goal.set | goal.step | goal.del | habit.add | habit.del | habit.toggle | dep.set
async function _POST(req: Request, { params }: P) {
  const u = await getUid(); const wid = params.id;
  const role = u ? await db.memberRole(wid, u) : null; if (!u || !role) return err('Dilarang', 403);
  const b = await req.json().catch(() => null); if (!b || typeof b !== 'object') return err('Data tidak valid');
  const evs = await db.listEvents(wid); const op = String(b.op || '');
  const find = (type: string, id: unknown) => evs.find((e) => e.type === type && e.id === String(id));

  // ---------- Goals ----------
  if (op === 'goal.add') {
    const title = String(b.title || '').trim().slice(0, 80); if (!title) return err('Judul target wajib diisi');
    if (evs.filter((e) => e.type === 'goal').length >= 50) return err('Maksimal 50 target per folder');
    const tasks = await db.listTasks(wid); const ids = new Set(tasks.map((t) => t.id));
    const taskIds = (Array.isArray(b.taskIds) ? b.taskIds.map(String) : []).filter((id: string) => ids.has(id)).slice(0, 40);
    const due = DAY_RE.test(String(b.due || '')) ? String(b.due) : '';
    const target = Math.min(1e9, Math.max(1, num(b.target, 1)));
    await logEv(wid, '', u, 'goal', title, JSON.stringify({ target, current: 0, unit: String(b.unit || '').trim().slice(0, 20), due, taskIds }));
    return NextResponse.json({ ok: 1 });
  }
  if (op === 'goal.set' || op === 'goal.step') {
    const e = find('goal', b.id); if (!e) return err('Target tidak ditemukan', 404);
    const d = safe(e.data); const p: any = {};
    if (op === 'goal.step') d.current = Math.max(0, Math.min(1e9, num(d.current) + Math.trunc(num(b.delta))));
    else {
      if ('current' in b) d.current = Math.max(0, Math.min(1e9, num(b.current)));
      if ('target' in b) d.target = Math.min(1e9, Math.max(1, num(b.target, 1)));
      if ('due' in b) d.due = DAY_RE.test(String(b.due || '')) ? String(b.due) : '';
      if ('title' in b) { const t = String(b.title || '').trim().slice(0, 80); if (!t) return err('Judul target wajib diisi'); p.text = t; }
    }
    p.data = JSON.stringify(d); await db.updateEvent(e.id, p); emit(wid, 'log'); return NextResponse.json({ ok: 1 });
  }
  if (op === 'goal.del') {
    const e = find('goal', b.id); if (!e) return err('Target tidak ditemukan', 404);
    if (e.userId !== u && role !== 'admin') return err('Hanya pembuat target atau admin yang bisa menghapus', 403);
    await db.deleteEvent(e.id); emit(wid, 'log'); return NextResponse.json({ ok: 1 });
  }

  // ---------- Habits (pribadi) ----------
  if (op === 'habit.add') {
    const name = String(b.name || '').trim().slice(0, 40); if (!name) return err('Nama kebiasaan wajib diisi');
    if (evs.filter((e) => e.type === 'habit' && e.userId === u).length >= 20) return err('Maksimal 20 kebiasaan');
    const emoji = String(b.emoji || '✅').slice(0, 8);
    await quiet(wid, u, 'habit', name, JSON.stringify({ emoji })); return NextResponse.json({ ok: 1 });
  }
  if (op === 'habit.del') {
    const h = find('habit', b.id); if (!h || h.userId !== u) return err('Kebiasaan tidak ditemukan', 404);
    for (const e of evs.filter((x) => x.type === 'habitlog' && x.text === h.id)) await db.deleteEvent(e.id);
    await db.deleteEvent(h.id); return NextResponse.json({ ok: 1 });
  }
  if (op === 'habit.toggle') {
    const h = find('habit', b.id); if (!h || h.userId !== u) return err('Kebiasaan tidak ditemukan', 404);
    const today = wibDay(); const day = b.day ? String(b.day) : today;
    if (!DAY_RE.test(day) || day > today || day < addDays(today, -30)) return err('Tanggal tidak valid');
    const ex = evs.filter((e) => e.type === 'habitlog' && e.userId === u && e.text === h.id && e.data === day);
    if (ex.length) for (const e of ex) await db.deleteEvent(e.id); else await quiet(wid, u, 'habitlog', h.id, day);
    return NextResponse.json({ ok: 1, on: !ex.length });
  }

  // ---------- Dependensi tugas ----------
  if (op === 'dep.set') {
    const tasks = await db.listTasks(wid); const ids = new Set(tasks.map((t) => t.id)); const taskId = String(b.taskId || '');
    if (!ids.has(taskId)) return err('Tugas tidak ditemukan', 404);
    const want: string[] = [...new Set<string>(Array.isArray(b.deps) ? b.deps.map(String) : [])].filter((id) => ids.has(id) && id !== taskId).slice(0, 15);
    const map = parseDeps(evs); map.delete(taskId); const kept: string[] = [];
    for (const id of want) { if (wouldCycle(map, taskId, id)) return err('Dependensi ini membuat urutan berputar (saling menunggu)'); kept.push(id); map.set(taskId, kept); }
    const ex = evs.find((e) => e.type === 'dep' && e.text === taskId);
    if (!kept.length) { if (ex) await db.deleteEvent(ex.id); emit(wid, 'log'); return NextResponse.json({ ok: 1 }); }
    if (ex) { await db.updateEvent(ex.id, { data: JSON.stringify(kept) }); emit(wid, 'log'); } else await logEv(wid, '', u, 'dep', taskId, JSON.stringify(kept));
    return NextResponse.json({ ok: 1 });
  }
  return err('Operasi tidak dikenal');
}
export const POST = mon(_POST);
