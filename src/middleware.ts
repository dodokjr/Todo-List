import { NextResponse, type NextRequest } from 'next/server';

function secure(res: NextResponse) {
  res.headers.set('X-Frame-Options', 'SAMEORIGIN'); // cegah clickjacking
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin'); // token reset di URL tidak ikut terkirim ke situs lain
  if (process.env.NODE_ENV === 'production') res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  return res;
}

export function middleware(r: NextRequest) {
  const p = r.nextUrl.pathname;
  const to = (path: string) => secure(NextResponse.redirect(new URL(path, r.url)));
  // Area developer: login terpisah (cookie "dv"); keabsahan token dicek ulang di server component & API
  if (p.startsWith('/developer')) {
    if (p !== '/developer/login' && !r.cookies.get('dv')) return to('/developer/login');
  } else if (p.startsWith('/dashboard') && !r.cookies.get('s')) {
    return to('/login');
  }
  return secure(NextResponse.next());
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
