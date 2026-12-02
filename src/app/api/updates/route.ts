import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Catatan pembaruan terbaru untuk pengguna yang login (30 terakhir)
async function _GET() {
  if (!(await getUid())) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  return NextResponse.json((await db.listUpdates()).slice(0, 30));
}
export const GET = mon(_GET);
