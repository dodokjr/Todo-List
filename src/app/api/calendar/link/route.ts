import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { appUrl } from '@/lib/appurl';
import { feedToken } from '@/lib/feed';
export const dynamic = 'force-dynamic';
// Tautan langganan kalender milik pengguna yang sedang masuk
export async function GET(req: Request) {
  const uid = await getUid(); if (!uid) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const u = await db.userById(uid); if (!u) return NextResponse.json({ error: 'Akun tidak ditemukan' }, { status: 404 });
  const base = appUrl(new URL(req.url).host, new URL(req.url).protocol.replace(':', ''));
  const path = `/api/calendar/${uid}/${feedToken(uid, u.sessionVer)}.ics`;
  return NextResponse.json({ url: base + path, webcal: (base + path).replace(/^https?:/, 'webcal:') });
}
