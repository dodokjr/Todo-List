import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { nanoid } from 'nanoid';
import { limited } from '@/lib/limit';
import { addView, isBot, readViews } from '@/lib/views';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const off = () => NextResponse.json({ views: null });
const same = (req: Request) => {
  const o = req.headers.get('origin'); if (!o) return true;
  try { return new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; }
};

// Baca tanpa menghitung
export async function GET() {
  const v = await readViews().catch(() => null);
  return v ? NextResponse.json({ views: v }) : off();
}

// Hitung satu tampilan. Dipanggil browser sekali per sesi tab; bot dan permintaan dari situs lain diabaikan.
export async function POST(req: Request) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'x';
  if (!same(req) || isBot(req.headers.get('user-agent')) || limited(`view:${ip}`, 20)) {
    const v = await readViews().catch(() => null); // tetap tampilkan angka, tapi tidak menambah
    return v ? NextResponse.json({ views: v }) : off();
  }
  const jar = cookies(); const unique = !jar.get('vid');
  const v = await addView(unique).catch((e) => { console.error('[views]', e); return null; });
  if (!v) return off();
  const res = NextResponse.json({ views: v });
  if (unique) res.cookies.set('vid', nanoid(12), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31536000, path: '/' });
  return res;
}
