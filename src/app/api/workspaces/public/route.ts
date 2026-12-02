import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Daftar grup publik yang belum diikuti pengguna (kode ID tidak ikut dikirim)
async function _GET(req: Request) {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase();
  const mine = new Set((await db.listWorkspaces(u)).map((w) => w.id));
  const pub = (await db.listPublicWorkspaces()).filter((w) => !mine.has(w.id) && (!q || w.name.toLowerCase().includes(q) || (w.description || '').toLowerCase().includes(q))).slice(0, 30);
  const out = await Promise.all(pub.map(async (w) => ({ id: w.id, name: w.name, description: w.description || '', members: (await db.listMembers(w.id)).length })));
  return NextResponse.json(out.sort((a, b) => b.members - a.members));
}
export const GET = mon(_GET);
