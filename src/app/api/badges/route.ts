import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { allMarks } from '@/lib/badges';
export const dynamic = 'force-dynamic';
// ?ids=a,b,me : hanya menjawab ID yang ditanyakan, supaya daftar ID pengguna bertanda tidak bisa dikumpulkan
async function _GET(req: Request) {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').filter(Boolean).slice(0, 100);
  const marks = await allMarks();
  return NextResponse.json(Object.fromEntries(ids.flatMap((id) => { const m = marks.get(id === 'me' ? u : id); return m ? [[id, m]] : []; })));
}
export const GET = mon(_GET);
