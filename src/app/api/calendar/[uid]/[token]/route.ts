import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { limited } from '@/lib/limit';
import { feedUser } from '@/lib/feed';
import { myTasks } from '@/lib/mytasks';
import { tasksToIcs } from '@/lib/io';
export const dynamic = 'force-dynamic';
// Langganan kalender: Google Calendar / Apple Calendar / Outlook memuat tautan ini secara berkala (tanpa cookie login).
// Isi: tugas aktif milik pengguna (ditugaskan padanya, atau dibuatnya tanpa penanggung jawab) yang punya tanggal mulai/tenggat.
export async function GET(_: Request, { params }: { params: { uid: string; token: string } }) {
  if (limited(`cal:${params.uid}`, 60, 600000)) return new NextResponse('Terlalu sering', { status: 429, headers: { 'Retry-After': '600' } });
  const u = await feedUser(params.uid, params.token.replace(/\.ics$/i, ''));
  if (!u) return new NextResponse('Tautan tidak valid atau sudah dicabut', { status: 404 });
  const tasks = (await myTasks(u.id)).filter(({ t }) => t.status !== 'done' && (t.due || t.start));
  const ws = new Map((await db.listWorkspaces(u.id)).map((w) => [w.id, w.name]));
  const withFolder = tasks.map(({ t }) => ({ ...t, title: `${t.title} · ${ws.get(t.workspaceId) || ''}`.replace(/ · $/, '') }));
  const ics = tasksToIcs(withFolder as any, `TodoFlow · ${u.name}`).replace('X-WR-CALNAME', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H\r\nX-PUBLISHED-TTL:PT6H\r\nX-WR-CALNAME');
  return new NextResponse(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300', 'Content-Disposition': 'inline; filename="todoflow.ics"' } });
}
