// Kunci per browser untuk halaman masuk / daftar / lupa password.
// Pengguna boleh memasukkan email yang tidak terdaftar sebanyak FREE kali; percobaan berikutnya mengunci browser itu
// 10 menit, lalu 30 menit bila terkunci lagi. Keadaan disimpan di cookie httpOnly bertanda tangan (HMAC),
// jadi tetap berlaku di banyak instance server dan tidak bisa diubah dari browser. Menghapus cookie hanya melewati
// kunci ini; pembatas per IP di route auth menjadi cadangannya.
import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

const NAME = 'fl';
export const FREE = 2; // kesempatan memasukkan email yang tidak terdaftar
const LOCK_MIN = [10, 30]; // lama kunci: pertama 10 menit, berikutnya 30 menit
const WINDOW = 30 * 60000; // hitungan percobaan hangus bila tidak ada percobaan baru dalam 30 menit
const KEEP = 24 * 3600; // detik; ingatan "pernah terkunci" disimpan sehari

type S = { n: number; lv: number; until: number; t: number };

const secret = () => process.env.JWT_SECRET || 'dev-secret';
const mac = (b: string) => createHmac('sha256', secret()).update(b).digest('base64url');

function read(): S {
  const v = cookies().get(NAME)?.value || ''; const i = v.lastIndexOf('.');
  const empty: S = { n: 0, lv: 0, until: 0, t: 0 };
  if (i < 1) return empty;
  const body = v.slice(0, i); const a = Buffer.from(mac(body)); const b = Buffer.from(v.slice(i + 1));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return empty;
  try { const s = JSON.parse(Buffer.from(body, 'base64url').toString()); return { n: Number(s.n) || 0, lv: Number(s.lv) || 0, until: Number(s.until) || 0, t: Number(s.t) || 0 }; } catch { return empty; }
}

function write(s: S) {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url');
  cookies().set(NAME, `${body}.${mac(body)}`, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: KEEP, secure: process.env.NODE_ENV === 'production' });
}

/** Waktu (ms epoch) kunci berakhir, atau 0 bila browser ini tidak sedang terkunci. */
export function lockedUntil(): number {
  const u = read().until; return u > Date.now() ? u : 0;
}

/** Catat satu email tidak terdaftar. Mengembalikan waktu kunci berakhir bila percobaan ini memicu kunci, selain itu 0. */
export function noteUnknownEmail(): number {
  const s = read(); const now = Date.now();
  const n = (s.t && now - s.t > WINDOW ? 0 : s.n) + 1;
  if (n <= FREE) { write({ ...s, n, t: now }); return 0; }
  const until = now + LOCK_MIN[Math.min(s.lv, LOCK_MIN.length - 1)] * 60000;
  write({ n: 0, lv: s.lv + 1, until, t: now });
  return until;
}
