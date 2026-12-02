import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { checkDev, setDevSession, devEnabled, DEV_COOKIE } from '@/lib/dev';
import { limited } from '@/lib/limit';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// POST /api/dev/login {username, password}  |  POST /api/dev/logout
async function _POST(req: Request, { params }: { params: { action: string } }) {
  if (params.action === 'logout') { cookies().delete(DEV_COOKIE); return NextResponse.json({ ok: 1 }); }
  if (params.action !== 'login') return err('Tidak ditemukan', 404);
  if (!devEnabled()) return err('Login developer belum diaktifkan (isi DEV_USERNAME & DEV_PASSWORD di .env)', 403);
  const ip = req.headers.get('x-forwarded-for') || 'x';
  if (limited(`dev:${ip}`, 5)) return err('Terlalu banyak percobaan, coba lagi 15 menit lagi', 429);
  const b = await req.json().catch(() => ({}));
  if (!checkDev(String(b.username || ''), String(b.password || ''))) return err('Username atau password developer salah', 401);
  await setDevSession(); return NextResponse.json({ ok: 1 });
}
export const POST = mon(_POST);
