import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { logEv } from '@/lib/log';
import { notifyAssigned } from '@/lib/tasknotify';
import { cleanLabels, cleanLinks } from '@/lib/taskx';
async function _GET(_: Request, { params }: { params: { id: string } }) {
  const u = await getUid(); if (!u || !(await db.isMember(params.id, u))) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  return NextResponse.json(await db.listTasks(params.id));
}
// Tambah tugas. Selain judul/prioritas/tenggat/penanggung jawab, boleh menyertakan: start, labels, links, remind, checklist (array teks atau [{t,a,u}])
async function _POST(req: Request, { params }: { params: { id: string } }) {
  const u = await getUid(); if (!u || !(await db.isMember(params.id, u))) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (!b.title?.trim()) return NextResponse.json({ error: 'Judul wajib diisi' }, { status: 400 });
  const id = nanoid();
  const items = (Array.isArray(b.checklist) ? b.checklist : []).slice(0, 30).map((x: any) => (typeof x === 'string' ? { t: x } : x))
    .map((x: any) => ({ i: nanoid(6), t: String(x?.t || '').trim().slice(0, 140), d: false })).filter((x: any) => x.t);
  const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
  await db.createTask({
    id, workspaceId: params.id, title: String(b.title).trim().slice(0, 200), status: 'todo', priority: ['low', 'med', 'high'].includes(b.priority) ? b.priority : 'med',
    due: b.due || '', assignee: b.assignee || '', start: date(b.start), checklist: items.length ? JSON.stringify(items) : '', timeSec: '0', timerStart: '', repeat: '', reminded: '',
    labels: cleanLabels(b.labels), links: b.links ? cleanLinks(b.links) : '', remind: ['0', '1', '2', '3', '7'].includes(String(b.remind)) ? String(b.remind) : '',
    createdBy: u, createdAt: new Date().toISOString(),
  });
  await logEv(params.id, id, u, 'activity', 'membuat tugas'); emit(params.id, 'tasks');
  const assignee = String(b.assignee || ''); if (assignee) await notifyAssigned({ id, workspaceId: params.id, title: String(b.title).trim(), assignee }, u); // penanggung jawab langsung diberi tahu
  return NextResponse.json({ ok: 1, id });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
