import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { parseLabels } from '@/lib/taskx';
export const dynamic = 'force-dynamic';
// Cari judul tugas / label di semua folder milik pengguna (untuk palet perintah)
async function _GET(req: Request) {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
  if (q.length < 2) return NextResponse.json([]);
  const ws = await db.listWorkspaces(u);
  const lists = await Promise.all(ws.map(async (w) => ((await db.listTasks(w.id)) || []).map((t) => ({ t, w }))));
  const hits = lists.flat()
    .filter(({ t }) => t.title.toLowerCase().includes(q) || parseLabels(t.labels).some((l) => l.toLowerCase().includes(q)))
    .sort((a, b) => Number(a.t.status === 'done') - Number(b.t.status === 'done') || (a.t.due || '9999').localeCompare(b.t.due || '9999'))
    .slice(0, 12)
    .map(({ t, w }) => ({ id: t.id, title: t.title, status: t.status, due: t.due, wid: w.id, ws: w.name }));
  return NextResponse.json(hits);
}
export const GET = mon(_GET);
