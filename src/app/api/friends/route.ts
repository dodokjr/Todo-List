import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { isOnline, lastSeenOf } from '@/lib/presence';
export const dynamic = 'force-dynamic';
// "Teman" = semua anggota dari grup tim yang kamu ikuti, lengkap dengan status online dan terakhir online
async function _GET() {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const teams = (await db.listWorkspaces(u)).filter((w) => w.type === 'team');
  const groups = new Map<string, string[]>();
  await Promise.all(teams.map(async (w) => {
    for (const m of await db.listMembers(w.id)) if (m.userId !== u) groups.set(m.userId, [...(groups.get(m.userId) || []), w.name]);
  }));
  const out = await Promise.all([...groups].map(async ([id, gs]) => {
    const x = await db.userById(id);
    return { userId: id, name: x?.name || '?', online: isOnline(id), lastSeen: lastSeenOf(id, x?.lastSeen), groups: gs };
  }));
  out.sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeen.localeCompare(a.lastSeen) || a.name.localeCompare(b.name, 'id'));
  return NextResponse.json(out);
}
export const GET = mon(_GET);
