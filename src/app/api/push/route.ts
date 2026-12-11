import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { limited } from '@/lib/limit';
import { cleanSub, pushCount, pushEnabled, pushKeys, removePush, savePush } from '@/lib/push';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// GET: apakah push aktif di server, kunci publik VAPID, dan jumlah perangkat terdaftar milik pengguna
async function _GET() {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  return NextResponse.json({ enabled: pushEnabled(), key: pushKeys()?.pub || '', count: pushEnabled() ? await pushCount(u) : 0 });
}
// POST {subscription}: daftarkan perangkat ini
async function _POST(req: Request) {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  if (!pushEnabled()) return err('Push belum aktif. Admin server perlu mengisi VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY.', 503);
  if (limited(`push:${u}`, 20, 600000)) return err('Terlalu sering, coba lagi nanti.', 429);
  const b = await req.json().catch(() => ({})); const sub = cleanSub(b.subscription); if (!sub) return err('Langganan tidak valid');
  await savePush(u, sub); return NextResponse.json({ ok: 1 });
}
// DELETE {endpoint}: lepas perangkat ini
async function _DELETE(req: Request) {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  const b = await req.json().catch(() => ({})); const e = String(b.endpoint || ''); if (e) await removePush(u, e);
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const DELETE = mon(_DELETE);
