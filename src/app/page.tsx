import Link from 'next/link';
import { FiColumns, FiUsers, FiZap, FiClock, FiCheckSquare, FiMoon, FiArrowRight, FiArrowUpRight } from 'react-icons/fi';
import { getUid } from '@/lib/auth';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { Reveal, LiveBoard } from '@/components/LandingClient';

export const dynamic = 'force-dynamic';

const FEATURES = [
  [FiColumns, 'Papan, timeline, kalender', 'Satu pekerjaan, tiga cara melihatnya: kolom status, bar jadwal, atau kalender bulanan.'],
  [FiUsers, 'Tim dengan role', 'Undang rekan lewat ID tim. Admin mengatur anggota, semua anggota bebas mengubah tugas.'],
  [FiZap, 'Real-time', 'Rekan memindahkan kartu, layarmu ikut berubah. Tidak ada tombol refresh.'],
  [FiClock, 'Timer per tugas', 'Catat berapa lama sebuah tugas dikerjakan. Angkanya sama untuk seluruh tim.'],
  [FiCheckSquare, 'Checklist', 'Tugas besar dipecah jadi langkah kecil, progresnya kelihatan sekilas.'],
  [FiMoon, 'Mode gelap', 'Enak dipandang, mau jam dua siang atau jam dua pagi.'],
] as const;

const STEPS = [
  ['Buat akun', 'Folder pribadimu langsung siap dipakai.'],
  ['Buat atau gabung tim', 'Kirim ID tim ke rekan. Mereka masuk cukup dengan satu kolom.'],
  ['Kerjakan bersama', 'Tugas, penanggung jawab, dan tenggat ada di satu tempat.'],
];

const TICKER = ['Papan', 'Timeline', 'Kalender', 'Timer', 'Checklist', 'Tim', 'Real-time', 'Mode gelap'];

const primary =
  'group inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ink bg-moss px-6 py-3 font-medium text-white shadow-[4px_4px_0_0_rgb(var(--ink,20_20_20)/1)] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_rgb(var(--ink,20_20_20)/1)] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30';
const ghost = 'rounded-xl px-3.5 py-2 text-sm transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss';

const CSS = `
.reveal{opacity:0;transform:translateY(26px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.reveal.is-in{opacity:1;transform:none}

@keyframes rise{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
.hero-in{opacity:0;animation:rise .9s cubic-bezier(.2,.7,.2,1) forwards}

@keyframes draw{to{stroke-dashoffset:0}}
.squiggle path{stroke-dasharray:320;stroke-dashoffset:320;animation:draw 1.1s .9s cubic-bezier(.6,0,.2,1) forwards}

@keyframes marquee{to{transform:translateX(-50%)}}
.marquee-track{animation:marquee 32s linear infinite}
.marquee:hover .marquee-track{animation-play-state:paused}

@keyframes bob{50%{transform:translateY(-6px) rotate(-3deg)}}
.bob{animation:bob 4s ease-in-out infinite}

@keyframes pulse-dot{0%{box-shadow:0 0 0 0 rgb(var(--moss,60 110 80)/.55)}100%{box-shadow:0 0 0 7px transparent}}
.live-dot{animation:pulse-dot 1.8s ease-out infinite}

@keyframes cursor-fly{
  0%{transform:translate(18%,45%)}
  25%{transform:translate(52%,70%)}
  50%{transform:translate(78%,30%)}
  75%{transform:translate(40%,18%)}
  100%{transform:translate(18%,45%)}
}
.cursor-fly{animation:cursor-fly 11s ease-in-out infinite}

@keyframes spin-slow{to{transform:rotate(360deg)}}
.spin-slow{animation:spin-slow 18s linear infinite}

.grain{background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}

.num-outline{-webkit-text-stroke:1.5px currentColor;color:transparent}

.row-line{background:linear-gradient(currentColor,currentColor) left bottom/0 2px no-repeat;transition:background-size .5s cubic-bezier(.2,.7,.2,1)}
.feat:hover .row-line{background-size:100% 2px}

@media (prefers-reduced-motion:reduce){
  *{animation:none!important;transition:none!important}
  .reveal,.hero-in{opacity:1!important;transform:none!important}
  .squiggle path{stroke-dashoffset:0}
}
`;

export default async function Landing() {
  const uid = await getUid();
  const cta = uid ? '/dashboard' : '/register';
  const year = new Date().getFullYear();

  return (
    <div className="relative overflow-x-hidden">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-50 opacity-[0.045] mix-blend-multiply dark:mix-blend-screen" />

      <header className="sticky top-0 z-20 px-3 pt-3">
        <div className="mx-auto flex max-w-6xl items-center gap-2 rounded-2xl border border-ink/10 bg-paper/75 px-3 py-2 backdrop-blur-md">
          <Logo />
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <a href="#fitur" className={`hidden sm:block ${ghost}`}>Fitur</a>
            <a href="#cara" className={`hidden sm:block ${ghost}`}>Cara kerja</a>
            <ThemeToggle />
            {!uid && <Link href="/login" className={ghost}>Masuk</Link>}
            <Link
              href={cta}
              className="rounded-xl bg-ink px-4 py-2 font-medium text-paper transition hover:bg-moss focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
            >
              {uid ? 'Buka dashboard' : 'Daftar'}
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-16 px-4 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div className="space-y-7">
          <p className="hero-in font-mono text-sm text-ink/60" style={{ animationDelay: '0ms' }}>
            <span className="text-moss">●</span> untuk sendiri, maupun bersama tim
          </p>

          <h1 className="hero-in font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-6xl xl:text-7xl" style={{ animationDelay: '120ms' }}>
            Semua tugas, di satu tempat yang{' '}
            <span className="relative inline-block italic text-moss">
              tenang
              <svg className="squiggle absolute -bottom-2 left-0 w-full" viewBox="0 0 200 14" fill="none" preserveAspectRatio="none" aria-hidden>
                <path d="M2 9c18-8 30 6 48-1s30-7 48 0 30 6 48-1 36-5 52 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
            .
          </h1>

          <p className="hero-in max-w-md text-lg leading-relaxed text-ink/70" style={{ animationDelay: '260ms' }}>
            Atur pekerjaan lewat papan, timeline, dan kalender. Catat waktu, centang checklist, dan kerja bareng tim tanpa saling menunggu.
          </p>

          <div className="hero-in flex flex-wrap items-center gap-4" style={{ animationDelay: '380ms' }}>
            <Link href={cta} className={primary}>
              {uid ? 'Buka dashboard' : 'Mulai sekarang'}
              <FiArrowRight className="transition-transform group-hover:translate-x-1" />
            </Link>
            {!uid && (
              <Link href="/login" className="text-sm underline decoration-ink/30 underline-offset-4 transition hover:decoration-moss">
                Sudah punya akun
              </Link>
            )}
          </div>
        </div>

        <div className="hero-in" style={{ animationDelay: '300ms' }}>
          <LiveBoard />
        </div>
      </section>

      {/* Ticker */}
      <div className="marquee overflow-hidden border-y-2 border-ink bg-accent/70 py-3" aria-hidden>
        <div className="marquee-track flex w-max gap-10 whitespace-nowrap font-display text-xl font-semibold text-ink">
          {[...TICKER, ...TICKER, ...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-10">
              {t}
              <span className="spin-slow inline-block text-moss">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* Fitur */}
      <section id="fitur" className="mx-auto grid max-w-6xl scroll-mt-24 gap-12 px-4 py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <p className="mb-3 font-mono text-sm text-moss">/ fitur</p>
          <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Yang dibutuhkan, <em className="text-moss">secukupnya.</em>
          </h2>
          <p className="mt-4 max-w-sm text-ink/70">Enam alat inti untuk menjaga pekerjaan tetap rapi. Tidak lebih, tidak kurang.</p>
        </Reveal>

        <ul className="divide-y divide-ink/15 border-y border-ink/15">
          {FEATURES.map(([Ic, t, d], i) => (
            <li key={t}>
              <Reveal delay={i * 60}>
                <div className="feat group flex items-start gap-5 py-7 transition-colors hover:text-moss md:gap-8">
                  <span className="pt-1.5 font-mono text-sm text-ink/40">{String(i + 1).padStart(2, '0')}</span>
                  <div className="flex-1">
                    <h3 className="row-line inline font-display text-2xl font-semibold text-ink group-hover:text-moss">{t}</h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/70">{d}</p>
                  </div>
                  <Ic size={22} className="mt-1.5 shrink-0 text-ink/30 transition duration-300 group-hover:-rotate-12 group-hover:scale-125 group-hover:text-moss" />
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Cara kerja */}
      <section id="cara" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
        <Reveal>
          <p className="mb-3 font-mono text-sm text-moss">/ cara kerja</p>
          <h2 className="mb-14 max-w-xl font-display text-4xl font-semibold tracking-tight md:text-5xl">Tiga langkah, langsung jalan.</h2>
        </Reveal>

        <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <Reveal delay={i * 140}>
                <div className="group relative">
                  <span className="num-outline block font-display text-8xl font-semibold leading-none text-ink/30 transition-colors duration-500 group-hover:text-moss">{i + 1}</span>
                  <div className="mt-4 h-0.5 w-12 bg-moss transition-all duration-500 group-hover:w-full" />
                  <h3 className="mt-5 font-display text-xl font-semibold">{t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{d}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border-2 border-ink bg-moss px-8 py-14 text-white shadow-[8px_8px_0_0_rgb(var(--ink,20_20_20)/1)] md:px-16 md:py-20">
            <span aria-hidden className="spin-slow absolute -right-6 -top-6 select-none text-9xl text-white/15">✦</span>
            <span aria-hidden className="spin-slow absolute -bottom-10 left-1/3 select-none text-7xl text-white/10">✦</span>
            <h2 className="relative max-w-2xl font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Siap merapikan <em>hari-harimu?</em>
            </h2>
            <p className="relative mt-4 max-w-md text-white/80">Buat akun, dan folder pribadimu langsung siap.</p>
            <Link
              href={cta}
              className="group relative mt-9 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-paper px-6 py-3 font-medium text-ink transition hover:-translate-y-0.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
            >
              {uid ? 'Buka dashboard' : 'Daftar sekarang'}
              <FiArrowUpRight className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="mt-8 border-t border-ink/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="text-sm text-ink/60">Daftar tugas untuk pribadi dan tim.</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/70">
            <a href="#fitur" className="transition hover:text-ink">Fitur</a>
            <a href="#cara" className="transition hover:text-ink">Cara kerja</a>
            <Link href={uid ? '/dashboard' : '/login'} className="transition hover:text-ink">{uid ? 'Dashboard' : 'Masuk'}</Link>
          </nav>
        </div>
        <div className="border-t border-ink/10 px-4 py-5 text-center text-sm text-ink/60">
          Copyright © {year}{' '}
          <a href="https://mfikria.vercel.app" target="_blank" rel="noopener noreferrer" className="font-medium text-moss underline-offset-4 hover:underline">mfikria</a>.
          {' '}Semua hak dilindungi.
        </div>
      </footer>
    </div>
  );
}