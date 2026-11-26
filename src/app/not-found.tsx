import Link from 'next/link';
import { FiArrowLeft, FiHome, FiSearch } from 'react-icons/fi';
import Logo from '@/components/Logo';

export const metadata = { title: 'Halaman tidak ditemukan · TodoFlow' };

const CSS = `
@keyframes nf-rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
.nf-rise{opacity:0;animation:nf-rise .8s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes nf-float{0%,100%{transform:translate(0,0)}50%{transform:translate(-18px,14px)}}
.nf-float{animation:nf-float 9s ease-in-out infinite}
@keyframes nf-bob{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-14px) rotate(4deg)}}
.nf-bob{animation:nf-bob 3.6s ease-in-out infinite}
@keyframes nf-drop{0%{opacity:0;transform:translateY(-60px) scale(.7) rotate(-12deg)}60%{opacity:1;transform:translateY(6px) scale(1.06) rotate(3deg)}100%{opacity:1;transform:none}}
.nf-drop{opacity:0;animation:nf-drop .9s cubic-bezier(.34,1.4,.64,1) forwards}
@keyframes nf-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
.nf-zero:hover{animation:nf-wiggle .5s ease-in-out}
@media (prefers-reduced-motion:reduce){
  .nf-rise,.nf-drop{opacity:1;animation:none}
  .nf-float,.nf-bob,.nf-zero:hover{animation:none!important}
}
`;

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-6 py-16">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div aria-hidden className="nf-float pointer-events-none absolute -right-16 -top-20 h-80 w-80 rounded-full bg-moss/20 blur-3xl" />
      <div aria-hidden className="nf-float pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-accent/20 blur-3xl [animation-delay:-4s]" />

      <div className="relative flex w-full max-w-lg flex-col items-center text-center">
        <div className="nf-rise" style={{ animationDelay: '0ms' }}>
          <Logo />
        </div>

        <div className="mt-10 flex items-center justify-center gap-2 font-display text-[7rem] font-semibold leading-none tracking-tight sm:text-[9rem]" aria-hidden>
          <span className="nf-drop text-moss" style={{ animationDelay: '100ms' }}>4</span>
          <span className="nf-drop" style={{ animationDelay: '220ms' }}>
            <span className="nf-bob nf-zero grid h-24 w-24 place-items-center rounded-[2rem] bg-moss/10 text-moss ring-1 ring-moss/20 sm:h-32 sm:w-32">
              <FiSearch className="h-12 w-12 sm:h-16 sm:w-16" />
            </span>
          </span>
          <span className="nf-drop text-accent" style={{ animationDelay: '340ms' }}>4</span>
        </div>

        <h1 className="nf-rise mt-8 font-display text-3xl font-semibold tracking-tight sm:text-4xl" style={{ animationDelay: '450ms' }}>
          Halaman tidak ditemukan
        </h1>
        <p className="nf-rise mt-3 max-w-sm text-ink/65" style={{ animationDelay: '540ms' }}>
          Tautannya mungkin salah, atau grup ini sudah dihapus atau kamu bukan anggotanya. Kalau grupnya privat, minta ID tim ke admin.
        </p>

        <div className="nf-rise mt-8 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: '640ms' }}>
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-2 rounded-xl bg-moss px-5 py-3 text-sm font-medium text-white shadow-[0_8px_20px_-8px] shadow-moss/60 transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
          >
            <FiHome size={16} className="transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
            Ke Beranda
          </Link>
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-xl border border-ink/15 px-5 py-3 text-sm font-medium text-ink/70 transition duration-300 hover:-translate-y-0.5 hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
          >
            <FiArrowLeft size={16} className="transition-transform duration-300 group-hover:-translate-x-1" />
            Halaman utama
          </Link>
        </div>
      </div>
    </main>
  );
}
