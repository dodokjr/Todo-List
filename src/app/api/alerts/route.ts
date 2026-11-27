import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Alert aktif milik pengguna yang login (untuk semua pengguna atau ditujukan kepadanya)
export async function GET() {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const now = new Date().toISOString();
  const list = (await db.listAlerts()).filter((a) => (a.target === 'all' || a.target === u) && (!a.expiresAt || a.expiresAt > now));
  return NextResponse.json(list.slice(0, 50));
}
