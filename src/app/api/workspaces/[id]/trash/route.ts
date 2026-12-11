import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { logEv } from '@/lib/log';
import { daysLeft, readTrash, restoreDeps, revive } from '@/lib/trash';
import type { Ev } from '@/lib/types';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };
async function who(id: string) { const u = await getUid(); return u && (await db.isMember(id, u)) ? u : null; }

// Hapus permanen: entri sampah beserta komentar tugas (kecuali tugasnya sudah hidup lagi).
// Riwayat 'activity' & 'time' tetap disimpan: streak, lencana, dan Laporan dihitung dari situ.
async function destroy(wid: string, entries: Ev[]) {
  if (!entries.length) return;
  const ids = new Set(entries.map((e) => e.text));
  for (const t of await db.listTasks(wid)) ids.delete(t.id);
  for (const e of (await db.listEvents(wid)).filter((x) => x.type === 'comment' && ids.has(x.taskId))) await db.deleteEvent(e.id);
  for (const e of entries) await db.deleteEvent(e.id);
}

// Daftar isi tempat sampah. Yang sudah lewat 30 hari dibersihkan di sini.
async function _GET(_: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  const all = await db.listEventsByType(params.id, 'trash');
  const old = all.filter((e) => !daysLeft(e.createdAt));
  try { await destroy(params.id, old); } catch (e) { console.error('[trash]', e); }
  const items = all.filter((e) => daysLeft(e.createdAt)).reverse().flatMap((e) => {
    const d = readTrash(e);
    return d ? [{ id: e.id, title: d.task.title, status: d.task.status, due: d.task.due, deletedBy: e.userId, deletedAt: e.createdAt, left: daysLeft(e.createdAt) }] : [];
  });
  return NextResponse.json({ items, canPurge: (await db.memberRole(params.id, u)) === 'admin' });
}

// Pulihkan {id}: semua anggota boleh (sama seperti menghapus)
async function _POST(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({}));
  const all = await db.listEventsByType(params.id, 'trash');
  const entry = all.find((e) => e.id === id); const d = entry && readTrash(entry);
  if (!entry || !d || !daysLeft(entry.createdAt)) return err('Tugas sudah tidak ada di Tempat Sampah.', 404);
  if (!(await db.taskById(d.task.id))) {
    const members = new Set((await db.listMembers(params.id)).map((m) => m.userId));
    await db.createTask({ ...revive(d.task, entry.createdAt, members), workspaceId: params.id });
    await logEv(params.id, d.task.id, u, 'activity', 'memulihkan tugas dari Tempat Sampah');
    try {
      const alive = new Set((await db.listTasks(params.id)).map((t) => t.id));
      const evs = await db.listEvents(params.id);
      for (const [taskId, list] of restoreDeps(d, evs, alive)) {
        const ex = evs.find((e) => e.type === 'dep' && e.text === taskId);
        if (ex) await db.updateEvent(ex.id, { data: JSON.stringify(list) }); else await logEv(params.id, '', u, 'dep', taskId, JSON.stringify(list));
      }
    } catch (e) { console.error('[trash] dep', e); }
  }
  for (const e of all.filter((x) => x.text === entry.text)) await db.deleteEvent(e.id); // termasuk entri ganda
  emit(params.id, 'tasks'); emit(params.id, 'log'); return NextResponse.json({ ok: 1 });
}

// Hapus permanen {id} atau {all: true}: hanya admin folder
async function _DELETE(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  if ((await db.memberRole(params.id, u)) !== 'admin') return err('Hanya admin folder yang bisa menghapus permanen.', 403);
  const b = await req.json().catch(() => ({}));
  const all = await db.listEventsByType(params.id, 'trash');
  await destroy(params.id, b.all === true ? all : all.filter((e) => e.id === b.id));
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const DELETE = mon(_DELETE);
