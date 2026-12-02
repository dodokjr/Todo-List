import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { logEv } from '@/lib/log';
import { cleanLabels } from '@/lib/taskx';
import { namedMembers } from '@/lib/members';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const ST: Record<string, string> = { todo: 'todo', doing: 'doing', done: 'done', 'akan dikerjakan': 'todo', 'sedang berjalan': 'doing', selesai: 'done' };
const PR: Record<string, string> = { low: 'low', med: 'med', high: 'high', rendah: 'low', sedang: 'med', tinggi: 'high' };
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) ? String(v).trim() : '');
// Impor tugas dari CSV yang sudah diurai di klien: {tasks:[{title,priority,status,due,start,assignee,labels}]}, maksimal 200 baris
async function _POST(req: Request, { params }: { params: { id: string } }) {
  const u = await getUid(); if (!u || !(await db.isMember(params.id, u))) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({})); const rows: any[] = Array.isArray(b.tasks) ? b.tasks.slice(0, 200) : [];
  if (!rows.length) return err('Tidak ada tugas untuk diimpor');
  const w = await db.workspaceById(params.id); const ms = w?.type === 'team' ? await namedMembers(params.id) : [];
  let n = 0;
  for (const r of rows) {
    const title = String(r?.title || '').trim().slice(0, 200); if (!title) continue;
    const by = String(r?.assignee || '').trim().toLowerCase();
    const assignee = ms.find((m) => m.name.toLowerCase() === by || m.userId === by)?.userId || u;
    await db.createTask({
      id: nanoid(), workspaceId: params.id, title, status: ST[String(r?.status || '').trim().toLowerCase()] || 'todo', priority: PR[String(r?.priority || '').trim().toLowerCase()] || 'med',
      due: date(r?.due), assignee, start: date(r?.start), checklist: '', timeSec: '0', timerStart: '', repeat: '', reminded: '', labels: cleanLabels(r?.labels), links: '', remind: '', createdBy: u, createdAt: new Date().toISOString(),
    });
    n++;
  }
  if (n) { await logEv(params.id, '', u, 'activity', `mengimpor ${n} tugas dari CSV`); emit(params.id, 'tasks'); }
  return NextResponse.json({ ok: 1, imported: n });
}
export const POST = mon(_POST);
