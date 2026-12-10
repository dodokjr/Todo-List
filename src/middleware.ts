import { NextResponse, type NextRequest } from 'next/server';

function secure(res: NextResponse) {
  res.headers.set('X-Frame-Options', 'SAMEORIGIN'); // cegah clickjacking
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin'); // token reset di URL tidak ikut terkirim ke situs lain
  if (process.env.NODE_ENV === 'production') res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  return res;
}

// Mode maintenance: status ditanyakan ke /api/maintenance dan di-cache 30 detik per isolate.
// Tetap terbuka saat maintenance: area developer, /api/dev (termasuk terminal), cron, status maintenance, dan file statis.
const OPEN = /^\/(developer|api\/dev|api\/maintenance|api\/cron|maintenance)(\/|$)/;
type Maint = { on: boolean; message: string; eta: string } | null;
async function maintenance(r: NextRequest): Promise<Maint> {
  const g = globalThis as any; const c = g.__mw as { v: Maint; t: number } | undefined;
  if (c && Date.now() - c.t < 30000) return c.v;
  try {
    const res = await fetch(new URL('/api/maintenance', r.nextUrl.origin), { cache: 'no-store', signal: AbortSignal.timeout(1500) });
    const v: Maint = res.ok ? await res.json() : (c?.v ?? null);
    g.__mw = { v, t: Date.now() }; return v;
  } catch { g.__mw = { v: c?.v ?? null, t: Date.now() }; return c?.v ?? null; } // gagal cek: jangan mengunci pengguna
}

export async function middleware(r: NextRequest) {
  const p = r.nextUrl.pathname;
  const to = (path: string) => secure(NextResponse.redirect(new URL(path, r.url)));
  if (!OPEN.test(p) && !/\.[a-z0-9]+$/i.test(p)) {
    const m = await maintenance(r);
    if (m?.on) {
      if (p.startsWith('/api/')) return secure(NextResponse.json({ error: 'TodoFlow sedang pemeliharaan.', maintenance: true, message: m.message }, { status: 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } }));
      const h = new Headers(r.headers); h.set('x-maint', '1'); // dibaca root layout agar tidak membuka koneksi realtime
      return secure(NextResponse.rewrite(new URL('/maintenance', r.url), { status: 503, request: { headers: h } }));
    }
  }
  // Area developer: login terpisah (cookie "dv"); keabsahan token dicek ulang di server component & API
  if (p.startsWith('/developer')) {
    if (p !== '/developer/login' && !r.cookies.get('dv')) return to('/developer/login');
  } else if (p.startsWith('/dashboard') && !r.cookies.get('s')) {
    return to('/login');
  }
  return secure(NextResponse.next());
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
