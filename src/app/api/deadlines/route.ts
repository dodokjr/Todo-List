import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { addDays } from '@/lib/taskx';
export const dynamic = 'force-dynamic';
// Tugas milik pengguna yang belum selesai dan tenggatnya <= ?to=YYYY-MM-DD (tanggal perangkat). Dipakai untuk notifikasi tenggat.
// Tugas dengan pengingat kustom (remind = N hari sebelum tenggat) masuk daftar mulai N hari sebelum tenggatnya, bukan hanya H-1.
// Hasil disimpan 60 detik di memori agar polling dari beberapa tab tidak membebani database.
const g = globalThis as any;
const cache: Map<string, { t: number; to: string; data: unknown[] }> = g.__dl || (g.__dl = new Map());
async function _GET(req: Request) {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const to = new URL(req.url).searchParams.get('to') || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(to)) return NextResponse.json({ error: 'Parameter "to" tidak valid' }, { status: 400 });
  const hit = cache.get(u); if (hit && hit.to === to && Date.now() - hit.t < 60000) return NextResponse.json(hit.data);
  const ws = await db.listWorkspaces(u);
  const lists = await Promise.all(ws.map(async (w) => ((await db.listTasks(w.id)) || []).map((t) => ({ t, w }))));
  const data = lists.flat()
    .filter(({ t }) => t.status !== 'done' && !!t.due && (t.remind ? addDays(t.due, -Number(t.remind)) <= addDays(to, -1) : t.due <= to) && (t.assignee ? t.assignee === u : t.createdBy === u))
    .map(({ t, w }) => ({ id: t.id, title: t.title, due: t.due, wid: w.id, ws: w.name }))
    .sort((a, b) => a.due.localeCompare(b.due)).slice(0, 50);
  if (cache.size > 500) cache.clear();
  cache.set(u, { t: Date.now(), to, data });
  return NextResponse.json(data);
}
export const GET = mon(_GET);
