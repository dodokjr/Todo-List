import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { logEv } from '@/lib/log';
import { notifyAssigned, notifyDone } from '@/lib/tasknotify';
import { cleanLabels, cleanLinks, parseItems } from '@/lib/taskx';
import { DONE_TEXT } from '@/lib/streak';
import { parseDeps } from '@/lib/planx';
import { packTrash } from '@/lib/trash';
const LBL: Record<string, string> = { todo: 'Akan dikerjakan', doing: 'Sedang berjalan', done: 'Selesai' };
function nextDue(d: string, r: string) {
  const x = new Date((d || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
  if (r === 'daily') x.setUTCDate(x.getUTCDate() + 1); else if (r === 'weekly') x.setUTCDate(x.getUTCDate() + 7); else x.setUTCMonth(x.getUTCMonth() + 1);
  return x.toISOString().slice(0, 10);
}
async function guard(id: string) { const u = await getUid(); const t = u ? await db.taskById(id) : null; return t && (await db.isMember(t.workspaceId, u!)) ? { t, u: u! } : null; }
// Semua anggota tim boleh mengubah / menghapus task apa pun
async function _PATCH(req: Request, { params }: { params: { id: string } }) {
  const g = await guard(params.id); if (!g) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const { t, u } = g; const b = await req.json().catch(() => null); const p: any = {}; const acts: string[] = [];
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 }); // sebelumnya body kosong/rusak menyebabkan error 500
  for (const k of ['title', 'status', 'priority', 'due', 'assignee', 'start', 'checklist', 'repeat']) if (k in b) p[k] = String(b[k]);
  if ('labels' in b) p.labels = cleanLabels(b.labels);
  if ('links' in b) p.links = cleanLinks(b.links);
  if ('remind' in b) p.remind = ['0', '1', '2', '3', '7'].includes(String(b.remind)) ? String(b.remind) : '';
  if ('due' in p || 'remind' in p) p.reminded = '';
  // Task Dependency ditegakkan di server: tugas tidak boleh mulai/selesai selama prasyaratnya belum selesai
  if (p.status && p.status !== 'todo' && p.status !== t.status) {
    const need = parseDeps(await db.listEvents(t.workspaceId)).get(t.id) || [];
    if (need.length) {
      const all = await db.listTasks(t.workspaceId); const open = need.map((id) => all.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x && x.status !== 'done');
      if (open.length) return NextResponse.json({ error: `Belum bisa: selesaikan dulu ${open.slice(0, 3).map((x) => `"${x.title.slice(0, 30)}"`).join(', ')}${open.length > 3 ? ` dan ${open.length - 3} lainnya` : ''}.`, blockers: open.map((x) => x.id) }, { status: 409 });
    }
  }
  if (p.status && p.status !== t.status) acts.push(p.status === 'done' ? DONE_TEXT : `memindahkan ke "${LBL[p.status] || p.status}"`);
  if ('labels' in p && p.labels !== (t.labels || '')) acts.push('mengubah label');
  if ('assignee' in p && p.assignee !== t.assignee) acts.push('mengubah penanggung jawab');
  if ('due' in p && p.due !== t.due) acts.push(`mengubah tenggat menjadi ${p.due || 'kosong'}`);
  if (p.status === 'done' && t.status !== 'done' && t.repeat) { // tugas berulang: buat salinan berikutnya
    const due = nextDue(t.due, t.repeat);
    const items = (() => { try { return JSON.parse(t.checklist || '[]').map((x: any) => ({ ...x, d: false })); } catch { return []; } })();
    await db.createTask({ ...t, labels: t.labels || '', links: t.links || '', remind: t.remind || '', id: nanoid(), status: 'todo', due, start: '', checklist: JSON.stringify(items), timeSec: '0', timerStart: '', reminded: '', createdAt: new Date().toISOString() });
    p.repeat = ''; acts.push(`membuat tugas berulang berikutnya (${due})`);
  }
  await db.updateTask(params.id, p);
  for (const a of acts) await logEv(t.workspaceId, t.id, u, 'activity', a);
  emit(t.workspaceId, 'tasks');
  if ('assignee' in p && p.assignee !== t.assignee) await notifyAssigned({ id: t.id, workspaceId: t.workspaceId, title: p.title || t.title, assignee: p.assignee }, u);
  // Subtugas yang baru diberikan ke seseorang: beri tahu orangnya
  if ('checklist' in p) {
    const before = new Map(parseItems(t.checklist).map((x) => [x.i, x.a || '']));
    for (const x of parseItems(p.checklist)) if (x.a && x.a !== (before.get(x.i) || '')) await notifyAssigned({ id: t.id, workspaceId: t.workspaceId, title: `${x.t} (${p.title || t.title})`, assignee: x.a }, u);
  }
  if (p.status === 'done' && t.status !== 'done') await notifyDone({ id: t.id, workspaceId: t.workspaceId, title: p.title || t.title, createdBy: t.createdBy }, u);
  return NextResponse.json({ ok: 1 });
}
async function _DELETE(_: Request, { params }: { params: { id: string } }) {
  const g = await guard(params.id); if (!g) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  // Salin ke Tempat Sampah dulu: bila gagal disimpan, tugas tidak jadi dihapus
  await logEv(g.t.workspaceId, '', g.u, 'trash', g.t.id, packTrash(g.t, await db.listEvents(g.t.workspaceId)));
  await db.deleteTask(params.id);
  // Bersihkan relasi dependensi yang menyangkut tugas ini
  try {
    for (const e of (await db.listEvents(g.t.workspaceId)).filter((x) => x.type === 'dep')) {
      if (e.text === params.id) { await db.deleteEvent(e.id); continue; }
      let a: string[] = []; try { a = JSON.parse(e.data || '[]'); } catch {}
      if (a.includes(params.id)) { const n = a.filter((x) => x !== params.id); if (n.length) await db.updateEvent(e.id, { data: JSON.stringify(n) }); else await db.deleteEvent(e.id); }
    }
  } catch {}
  emit(g.t.workspaceId, 'tasks'); emit(g.t.workspaceId, 'log'); return NextResponse.json({ ok: 1 });
}
export const PATCH = mon(_PATCH);
export const DELETE = mon(_DELETE);
