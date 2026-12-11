import { createHmac, timingSafeEqual } from 'crypto';
import { db } from './db';
// Tautan langganan kalender (.ics) per pengguna. Token = HMAC(uid + versi sesi), tanpa kolom baru di database.
// Mencabut semua sesi (ganti password / ganti email / "keluar dari semua perangkat") otomatis membuat tautan lama tidak berlaku.
const secret = () => process.env.JWT_SECRET || 'dev-secret';
export const feedToken = (uid: string, ver: number | string | undefined) => createHmac('sha256', secret()).update(`cal:${uid}:${Number(ver) || 0}`).digest('base64url').slice(0, 32);
export async function feedUser(uid: string, token: string) {
  const u = await db.userById(uid); if (!u) return null;
  const a = Buffer.from(feedToken(uid, u.sessionVer)); const b = Buffer.from(String(token));
  return a.length === b.length && timingSafeEqual(a, b) ? u : null;
}
