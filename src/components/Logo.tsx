import Link from 'next/link';

// Tanda logo: kotak hijau, centang putih, dan garis gelombang di bawahnya ("flow").
export function LogoMark({ className = 'h-8 w-8', light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <rect width="32" height="32" rx="9" className={light ? 'fill-white/20' : 'fill-moss'} />
      <path d="M9 15.5l4.6 4.6L23 10.5" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 25c2.4-2.2 4.4 1.6 7.5-.2s5-1.8 7.5.2" className={light ? 'stroke-white/70' : 'stroke-accent'} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ light = false, href = '/' }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} aria-label="TodoFlow, ke beranda" className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50">
      <LogoMark light={light} />
      <b className={`font-display text-xl tracking-tight ${light ? 'text-white' : ''}`}>TodoFlow</b>
    </Link>
  );
}