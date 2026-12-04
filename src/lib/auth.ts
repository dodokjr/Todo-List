import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';

// Di produksi JWT_SECRET wajib diisi: dengan kunci bawaan, siapa pun bisa memalsukan sesi.
function key() {
  const s = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!s || s.length < 32)) throw new Error('JWT_SECRET wajib diisi, minimal 32 karakter');
  return new TextEncoder().encode(s || 'dev-secret');
}

// Tiap pengguna punya "versi sesi" di database. Token hanya berlaku bila versinya sama,
// jadi mengganti versi = semua sesi di semua perangkat gugur.
// Disimpan sementara di memori supaya database tidak dibaca di setiap permintaan.
const TTL = 15000;
const g = globalThis as any;
const cache: Map<string, { v: number; t: number }> = g.__sv || (g.__sv = new Map());

async function currentVersion(uid: string) {
  const c = cache.get(uid);
  if (c && Date.now() - c.t < TTL) return c.v;
  try {
    const u = await db.userById(uid);
    const v = u ? Number(u.sessionVer) || 0 : -1; // -1: akun sudah dihapus
    cache.set(uid, { v, t: Date.now() });
    return v;
  } catch (e) {
    if (c) return c.v; // database sedang gangguan: pakai nilai terakhir
    throw e;
  }
}

export const sessionValid = async (uid: string, v: number) => (await currentVersion(uid)) === v;

export async function setSession(uid: string) {
  const v = Math.max(0, await currentVersion(uid));
  const t = await new SignJWT({ uid, v }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(key());
  cookies().set('s', t, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800, secure: process.env.NODE_ENV === 'production' });
}

// null = belum masuk atau sesi sudah dicabut. Melempar error bila database tidak bisa dicek.
export async function getSession(): Promise<{ uid: string; v: number } | null> {
  const t = cookies().get('s')?.value;
  if (!t) return null;
  let p;
  try { p = (await jwtVerify(t, key(), { algorithms: ['HS256'] })).payload; } catch { return null; }
  if (typeof p.uid !== 'string') return null;
  const v = Number(p.v) || 0;
  return (await sessionValid(p.uid, v)) ? { uid: p.uid, v } : null;
}

export async function getUid(): Promise<string | null> {
  try { return (await getSession())?.uid ?? null; } catch { return null; }
}

/** Cabut semua sesi milik pengguna ini, di semua perangkat. */
export async function revokeSessions(uid: string) {
  const v = Date.now();
  await db.updateUser(uid, { sessionVer: v });
  cache.set(uid, { v, t: v });
}
