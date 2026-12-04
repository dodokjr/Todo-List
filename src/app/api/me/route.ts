import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';
// Dipakai GlobalRealtime untuk tahu apakah sudah login setelah pindah halaman tanpa reload (mis. baru login). Juga dipakai untuk mendeteksi sesi yang sudah dicabut.
async function _GET() {
  try { return NextResponse.json({ uid: (await getSession())?.uid ?? null }); }
  catch { return NextResponse.json({ error: 'Sesi belum bisa dicek' }, { status: 503 }); }
}
export const GET = mon(_GET);
