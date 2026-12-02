import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
export const dynamic = 'force-dynamic';
// Dipakai GlobalRealtime untuk tahu apakah sudah login setelah pindah halaman tanpa reload (mis. baru login). Hanya baca token.
async function _GET() { return NextResponse.json({ uid: await getUid() }); }
export const GET = mon(_GET);
