import { NextResponse, type NextRequest } from 'next/server';
export function middleware(r: NextRequest) {
  const p = r.nextUrl.pathname;
  // Area developer: login terpisah (cookie "dv"); keabsahan token dicek ulang di server component & API
  if (p.startsWith('/developer')) {
    if (p === '/developer/login' || r.cookies.get('dv')) return;
    return NextResponse.redirect(new URL('/developer/login', r.url));
  }
  if (!r.cookies.get('s')) return NextResponse.redirect(new URL('/login', r.url));
}
export const config = { matcher: ['/dashboard/:path*', '/developer/:path*'] };
