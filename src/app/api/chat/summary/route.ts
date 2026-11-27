import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { summary } from '@/lib/chat';
export const dynamic = 'force-dynamic';
// Angka untuk lencana menu Chat: pesan belum dibaca + permintaan teman masuk
export async function GET() {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  return NextResponse.json(await summary(u));
}
