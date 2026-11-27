import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { createHash, timingSafeEqual } from 'crypto';
// Login Developer lewat .env (tanpa tabel pengguna):
//   DEV_USERNAME=...   DEV_PASSWORD=...   (opsional) DEV_JWT_SECRET=...
// Bila DEV_USERNAME / DEV_PASSWORD kosong, dashboard developer nonaktif.
const secret = () => process.env.DEV_JWT_SECRET || process.env.JWT_SECRET || '';
const key = () => new TextEncoder().encode(secret() + ':developer');
const hash = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(hash(a), hash(b));
export const DEV_COOKIE = 'dv';

// Di produksi wajib ada secret sendiri, supaya token developer tidak bisa dipalsukan dengan kunci bawaan
export const devEnabled = () => !!(process.env.DEV_USERNAME && process.env.DEV_PASSWORD) && (process.env.NODE_ENV !== 'production' || !!secret());

export function checkDev(username: string, password: string) {
  if (!devEnabled()) return false;
  const a = same(username, process.env.DEV_USERNAME!); const b = same(password, process.env.DEV_PASSWORD!); // keduanya selalu dihitung
  return a && b;
}
export async function setDevSession() {
  const t = await new SignJWT({ dev: 1 }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('4h').sign(key());
  cookies().set(DEV_COOKIE, t, { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 4 * 3600, secure: process.env.NODE_ENV === 'production' });
}
export async function isDev(): Promise<boolean> {
  if (!devEnabled()) return false;
  try { const t = cookies().get(DEV_COOKIE)?.value; return t ? (await jwtVerify(t, key())).payload.dev === 1 : false; } catch { return false; }
}
