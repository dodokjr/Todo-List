import Link from 'next/link';
import {
  FiColumns, FiUsers, FiZap, FiClock, FiCheckSquare, FiMoon, FiSun,
  FiArrowRight, FiArrowUpRight, FiCheck,
} from 'react-icons/fi';
import { getUid } from '@/lib/auth';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { Reveal, LiveBoard } from '@/components/LandingClient';
import { Spotlight, LiveTimer } from '@/components/LandingFx';

export const dynamic = 'force-dynamic';

const HEADLINE = ['Semua', 'tugas,', 'di', 'satu', 'tempat', 'yang'];

const STEPS = [
  ['Buat akun', 'Folder pribadimu langsung siap dipakai.'],
  ['Buat atau gabung tim', 'Kirim ID tim ke rekan. Mereka masuk cukup dengan satu kolom.'],
  ['Kerjakan bersama', 'Tugas, penanggung jawab, dan tenggat ada di satu tempat.'],
];

const TICKER = ['Papan', 'Timeline', 'Kalender', 'Timer', 'Checklist', 'Tim', 'Real-time', 'Mode gelap'];

const primary =
  'group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-ink bg-moss px-7 py-3.5 font-medium text-white shadow-[4px_4px_0_0_rgb(var(--ink,20_20_20)/1)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_0_rgb(var(--ink,20_20_20)/1)] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30';
const ghost =
  'rounded-xl px-3.5 py-2 text-sm transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss';
const card =
  'spot group relative overflow-hidden rounded-3xl border border-ink/10 bg-paper p-6 transition duration-500 hover:-translate-y-1 hover:border-moss/40 hover:shadow-[0_20px_50px_-20px_rgb(var(--moss,60_110_80)/.35)]';

const CSS = `
/* ---------- util ---------- */
.reveal{opacity:0;transform:translateY(28px) scale(.98);filter:blur(6px);transition:opacity .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1),filter .9s cubic-bezier(.2,.7,.2,1)}
.reveal.is-in{opacity:1;transform:none;filter:none}

/* ---------- progress scroll ---------- */
.progress{position:fixed;inset:0 0 auto 0;height:3px;z-index:60;background:linear-gradient(90deg,rgb(var(--moss,60 110 80)),rgb(var(--accent,240 200 90)));transform-origin:0 50%;transform:scaleX(0)}
@supports (animation-timeline:scroll()){
  .progress{animation:grow linear both;animation-timeline:scroll(root)}
  @keyframes grow{to{transform:scaleX(1)}}
}

/* ---------- hero: kata muncul satu-satu ---------- */
@keyframes word-in{from{opacity:0;transform:translateY(.55em) rotate(2deg);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
.word{display:inline-block;opacity:0;animation:word-in .8s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes rise{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
.hero-in{opacity:0;animation:rise .9s cubic-bezier(.2,.7,.2,1) forwards}

@keyframes shimmer{to{background-position:-200% 0}}
.shine{background-size:200% 100%;animation:shimmer 5s linear infinite}

@keyframes draw{to{stroke-dashoffset:0}}
.squiggle path{stroke-dasharray:320;stroke-dashoffset:320;animation:draw 1.1s 1.3s cubic-bezier(.6,0,.2,1) forwards}

/* ---------- aurora ---------- */
@keyframes drift-a{50%{transform:translate(8%,10%) scale(1.15)}}
@keyframes drift-b{50%{transform:translate(-10%,6%) scale(.9)}}
@keyframes drift-c{50%{transform:translate(6%,-10%) scale(1.1)}}
.aurora-a{animation:drift-a 14s ease-in-out infinite}
.aurora-b{animation:drift-b 18s ease-in-out infinite}
.aurora-c{animation:drift-c 16s ease-in-out infinite}

.dots{background-image:radial-gradient(rgb(var(--ink,20 20 20)/.14) 1px,transparent 1px);background-size:22px 22px;mask-image:radial-gradient(ellipse at 50% 30%,#000 20%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 50% 30%,#000 20%,transparent 70%)}

/* ---------- board melayang ---------- */
@keyframes float{50%{transform:translateY(-10px) rotate(.4deg)}}
.float{animation:float 7s ease-in-out infinite}

/* ---------- marquee ---------- */
@keyframes marquee{to{transform:translateX(-50%)}}
@keyframes marquee-rev{from{transform:translateX(-50%)}to{transform:none}}
.marquee{mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)}
.marquee-track{animation:marquee 34s linear infinite}
.marquee-track.rev{animation:marquee-rev 40s linear infinite}
.marquee:hover .marquee-track{animation-play-state:paused}

@keyframes spin-slow{to{transform:rotate(360deg)}}
.spin-slow{animation:spin-slow 18s linear infinite}

/* ---------- bento ---------- */
.spot::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .4s;background:radial-gradient(380px circle at var(--mx,50%) var(--my,50%),rgb(var(--moss,60 110 80)/.16),transparent 60%)}
.spot:hover::before{opacity:1}

/* papan mini: kartu berpindah kolom */
@keyframes hop{0%,18%{transform:translateX(0)}32%,50%{transform:translateX(112%) rotate(-3deg)}64%,82%{transform:translateX(224%) rotate(2deg)}96%,100%{transform:translateX(0)}}
.hop{animation:hop 9s cubic-bezier(.6,0,.3,1) infinite}

/* kursor rekan */
@keyframes cursor-fly{
  0%{transform:translate(10%,30%)}
  25%{transform:translate(58%,62%)}
  50%{transform:translate(78%,18%)}
  75%{transform:translate(30%,10%)}
  100%{transform:translate(10%,30%)}
}
.cursor-fly{animation:cursor-fly 10s ease-in-out infinite}

@keyframes pulse-dot{0%{box-shadow:0 0 0 0 rgb(var(--moss,60 110 80)/.55)}100%{box-shadow:0 0 0 8px transparent}}
.live-dot{animation:pulse-dot 1.8s ease-out infinite}

/* checklist berurutan */
@keyframes box-tick{0%,6%{background:transparent;border-color:rgb(var(--ink,20 20 20)/.3)}12%,86%{background:rgb(var(--moss,60 110 80));border-color:rgb(var(--moss,60 110 80))}96%,100%{background:transparent;border-color:rgb(var(--ink,20 20 20)/.3)}}
@keyframes mark-tick{0%,8%{opacity:0;transform:scale(.3)}14%,86%{opacity:1;transform:none}96%,100%{opacity:0;transform:scale(.3)}}
@keyframes lbl-tick{0%,8%{opacity:1;text-decoration-color:transparent}14%,86%{opacity:.5;text-decoration-color:currentColor}96%,100%{opacity:1;text-decoration-color:transparent}}
.box{animation:box-tick 7s ease-in-out infinite}
.mark{animation:mark-tick 7s cubic-bezier(.3,1.6,.5,1) infinite}
.lbl{text-decoration:line-through;animation:lbl-tick 7s ease-in-out infinite}

/* progress bar mengisi */
@keyframes fill{0%{width:8%}50%,86%{width:100%}100%{width:8%}}
.fill{animation:fill 7s ease-in-out infinite}

/* tombol mode gelap */
@keyframes knob{0%,40%{transform:translateX(0)}50%,90%{transform:translateX(2.25rem)}100%{transform:translateX(0)}}
@keyframes track{0%,40%{background:rgb(var(--ink,20 20 20)/.12)}50%,90%{background:rgb(var(--moss,60 110 80))}100%{background:rgb(var(--ink,20 20 20)/.12)}}
.knob{animation:knob 8s cubic-bezier(.6,0,.3,1) infinite}
.tgl{animation:track 8s ease-in-out infinite}
@keyframes sweep{0%,40%{transform:translateX(-110%)}50%,90%{transform:translateX(0)}100%{transform:translateX(-110%)}}
.sweep{animation:sweep 8s cubic-bezier(.6,0,.3,1) infinite}

/* ---------- langkah ---------- */
.num-outline{-webkit-text-stroke:1.5px currentColor;color:transparent}
@keyframes grow-line{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.step-line{transform-origin:left;transform:scaleX(0)}
.is-in .step-line{animation:grow-line 1s .3s cubic-bezier(.6,0,.2,1) forwards}

/* ---------- CTA ---------- */
@keyframes cta-a{50%{transform:translate(-12%,10%) scale(1.2)}}
@keyframes cta-b{50%{transform:translate(10%,-12%) scale(.9)}}
.cta-a{animation:cta-a 12s ease-in-out infinite}
.cta-b{animation:cta-b 15s ease-in-out infinite}

/* ---------- header: bayangan muncul saat scroll ---------- */
@supports (animation-timeline:scroll()){
  .hdr{animation:hdr linear both;animation-timeline:scroll(root);animation-range:0 140px}
  @keyframes hdr{to{box-shadow:0 14px 40px -16px rgb(0 0 0/.35);border-color:rgb(var(--ink,20 20 20)/.18)}}
  .parallax{animation:par linear both;animation-timeline:scroll(root);animation-range:0 800px}
  @keyframes par{to{transform:translateY(140px)}}
}

/* ---------- chip melayang di sekitar board ---------- */
@keyframes chip{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-12px) rotate(1.5deg)}}
.chip-a{animation:chip 6s ease-in-out infinite}
.chip-b{animation:chip 7s ease-in-out -2s infinite}
.chip-c{animation:chip 5.5s ease-in-out -4s infinite}

/* ---------- kartu: bingkai gradien saat hover ---------- */
.spot::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;opacity:0;transition:opacity .4s;background:linear-gradient(135deg,rgb(var(--moss,60 110 80)/.7),transparent 45%,rgb(var(--accent,240 200 90)/.7));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.spot:hover::after{opacity:1}

/* ---------- CTA: kilau lewat ---------- */
@keyframes sheen{from{background-position:150% 0}to{background-position:-50% 0}}
.sheen{background:linear-gradient(110deg,transparent 35%,rgb(255 255 255/.14) 50%,transparent 65%);background-size:250% 100%;animation:sheen 6s ease-in-out infinite}

.grain{background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}

@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important}
  .reveal,.hero-in,.word{opacity:1!important;transform:none!important;filter:none!important}
  .squiggle path{stroke-dashoffset:0}
  .step-line{transform:none}
  .progress{display:none}
}
`;

export default async function Landing() {
  const uid = await getUid();
  const cta = uid ? '/dashboard' : '/register';
  const year = new Date().getFullYear();

  return (
    <div className="relative overflow-x-hidden">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div aria-hidden className="progress" />
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-50 opacity-[0.04] mix-blend-multiply dark:mix-blend-screen" />

      {/* Header */}
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className="mx-auto flex max-w-6xl items-center gap-2 rounded-2xl border border-ink/10 bg-paper/70 px-3 py-2 hdr backdrop-blur-xl">
          <Logo />
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <a href="#fitur" className={`hidden sm:block ${ghost}`}>Fitur</a>
            <a href="#cara" className={`hidden sm:block ${ghost}`}>Cara kerja</a>
            <Link href="/docs" className={`hidden sm:block ${ghost}`}>Panduan</Link>
            <ThemeToggle />
            {!uid && <Link href="/login" className={ghost}>Masuk</Link>}
            <Link
              href={cta}
              className="rounded-xl bg-ink px-4 py-2 font-medium text-paper transition duration-300 hover:bg-moss hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
            >
              {uid ? 'Buka dashboard' : 'Daftar'}
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate mx-auto grid max-w-6xl items-center gap-16 px-4 pb-24 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div aria-hidden className="parallax pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[640px]">
          <div className="dots absolute inset-0" />
          <div className="aurora-a absolute left-[-6%] top-[8%] h-72 w-72 rounded-full bg-moss/30 blur-3xl" />
          <div className="aurora-b absolute right-[2%] top-[0%] h-80 w-80 rounded-full bg-accent/50 blur-3xl" />
          <div className="aurora-c absolute left-[38%] top-[40%] h-64 w-64 rounded-full bg-moss/20 blur-3xl" />
        </div>

        <div className="space-y-7">
          <p
            className="hero-in inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper/70 py-1.5 pl-2 pr-4 text-sm text-ink/70 backdrop-blur"
            style={{ animationDelay: '0ms' }}
          >
            <span className="live-dot h-2.5 w-2.5 rounded-full bg-moss" />
            Untuk sendiri, maupun bersama tim
          </p>

          <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-6xl xl:text-7xl">
            {HEADLINE.map((w, i) => (
              <span key={w + i} className="word mr-[0.22em]" style={{ animationDelay: `${150 + i * 90}ms` }}>
                {w}
              </span>
            ))}
            <span className="word relative" style={{ animationDelay: `${150 + HEADLINE.length * 90}ms` }}>
              <span className="shine bg-gradient-to-r from-moss via-accent to-moss bg-clip-text italic text-transparent">tenang</span>
              <svg className="squiggle absolute -bottom-2 left-0 w-full text-moss" viewBox="0 0 200 14" fill="none" preserveAspectRatio="none" aria-hidden>
                <path d="M2 9c18-8 30 6 48-1s30-7 48 0 30 6 48-1 36-5 52 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
            <span className="word" style={{ animationDelay: `${150 + (HEADLINE.length + 1) * 90}ms` }}>.</span>
          </h1>

          <p className="hero-in max-w-md text-lg leading-relaxed text-ink/70" style={{ animationDelay: '900ms' }}>
            Atur pekerjaan lewat papan, timeline, dan kalender. Catat waktu, centang checklist, dan kerja bareng tim tanpa saling menunggu.
          </p>

          <div className="hero-in flex flex-wrap items-center gap-5" style={{ animationDelay: '1050ms' }}>
            <Link href={cta} className={primary}>
              <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <span className="relative">{uid ? 'Buka dashboard' : 'Mulai sekarang'}</span>
              <FiArrowRight className="relative transition-transform group-hover:translate-x-1" />
            </Link>
            {!uid && (
              <Link href="/login" className="text-sm underline decoration-ink/30 underline-offset-4 transition hover:decoration-moss">
                Sudah punya akun
              </Link>
            )}
          </div>
        </div>

        <div className="hero-in" style={{ animationDelay: '500ms' }}>
          <div className="float relative">
            <div aria-hidden className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-moss/25 via-transparent to-accent/40 blur-2xl" />
            <LiveBoard />
            <span aria-hidden className="chip-a absolute -left-5 top-10 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-paper/80 px-3 py-2 text-xs font-medium shadow-lg backdrop-blur md:flex">
              <FiCheck className="text-moss" />Selesai tepat waktu
            </span>
            <span aria-hidden className="chip-b absolute -right-4 bottom-14 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-paper/80 px-3 py-2 text-xs font-medium shadow-lg backdrop-blur md:flex">
              <FiClock className="text-moss" /><LiveTimer start={5421} />
            </span>
            <span aria-hidden className="chip-c absolute -right-2 -top-3 hidden items-center gap-2 rounded-full border border-ink/10 bg-paper/80 px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur md:flex">
              <span className="live-dot h-2 w-2 rounded-full bg-moss" />Rina sedang online
            </span>
          </div>
        </div>
      </section>

      {/* Ticker: strip halus, warna netral */}
      <div className="relative border-y border-ink/10 bg-ink/[0.025] py-5" aria-hidden>
        <div className="space-y-3">
          {[false, true].map((rev) => (
            <div key={String(rev)} className="marquee overflow-hidden">
              <div className={`marquee-track flex w-max gap-3 whitespace-nowrap ${rev ? 'rev' : ''}`}>
                {[...(rev ? [...TICKER].reverse() : TICKER), ...(rev ? [...TICKER].reverse() : TICKER), ...(rev ? [...TICKER].reverse() : TICKER), ...(rev ? [...TICKER].reverse() : TICKER)].map((t, i) => (
                  <span
                    key={i}
                    className="group/pill flex items-center gap-2.5 rounded-full border border-ink/10 bg-paper/60 px-4 py-1.5 text-sm font-medium text-ink/55 backdrop-blur transition duration-300 hover:border-moss/40 hover:bg-moss/10 hover:text-moss"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-moss/60 transition duration-300 group-hover/pill:scale-150" />
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fitur: bento */}
      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24">
        <Reveal>
          <h2 className="max-w-2xl font-display text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Yang dibutuhkan, secukupnya.
          </h2>
          <p className="mt-4 max-w-md text-ink/70">Enam alat inti untuk menjaga pekerjaan tetap rapi. Tidak lebih, tidak kurang.</p>
        </Reveal>

        <div className="mt-12 grid gap-4 md:grid-cols-6">
          {/* Papan */}
          <Reveal className="md:col-span-4">
            <Spotlight className={`${card} h-full`}>
              <FiColumns className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Papan, timeline, kalender</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/70">
                Satu pekerjaan, tiga cara melihatnya: kolom status, bar jadwal, atau kalender bulanan.
              </p>
              <div aria-hidden className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border border-ink/10 bg-ink/[0.03] p-3">
                {['Rencana', 'Dikerjakan', 'Selesai'].map((c, i) => (
                  <div key={c} className="relative min-h-[104px] rounded-xl bg-paper/70 p-2">
                    <p className="mb-2 text-xs font-medium text-ink/50">{c}</p>
                    <div className="mb-1.5 h-5 rounded-md bg-ink/10" style={{ width: `${70 - i * 12}%` }} />
                    <div className="h-5 rounded-md bg-ink/10" style={{ width: `${45 + i * 15}%` }} />
                    {i === 0 && (
                      <div className="hop absolute inset-x-2 bottom-2 flex h-8 items-center rounded-lg border-2 border-ink bg-accent px-2 text-xs font-medium text-ink shadow-[2px_2px_0_0_rgb(var(--ink,20_20_20)/1)]">
                        Susun laporan
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Spotlight>
          </Reveal>

          {/* Real-time */}
          <Reveal delay={80} className="md:col-span-2">
            <Spotlight className={`${card} h-full`}>
              <FiZap className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Real-time</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Rekan memindahkan kartu, layarmu ikut berubah. Tidak ada tombol refresh.</p>
              <div aria-hidden className="relative mt-6 h-28 overflow-hidden rounded-2xl border border-ink/10 bg-ink/[0.03]">
                <div className="absolute left-3 top-3 h-6 w-24 rounded-md bg-ink/10" />
                <div className="absolute bottom-3 left-3 h-6 w-16 rounded-md bg-ink/10" />
                <div className="cursor-fly absolute left-0 top-0">
                  <svg width="18" height="18" viewBox="0 0 24 24" className="text-moss" fill="currentColor"><path d="M4 2l16 9-7 2-3 7z" /></svg>
                  <span className="ml-3 rounded-full bg-moss px-2 py-0.5 text-[11px] font-medium text-white">Rina</span>
                </div>
              </div>
            </Spotlight>
          </Reveal>

          {/* Tim */}
          <Reveal delay={0} className="md:col-span-2">
            <Spotlight className={`${card} h-full`}>
              <FiUsers className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Tim dengan role</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Undang rekan lewat ID tim. Admin mengatur anggota, semua anggota bebas mengubah tugas.</p>
              <div aria-hidden className="mt-6 flex items-center">
                <div className="flex -space-x-3">
                  {['A', 'R', 'D', 'S'].map((n, i) => (
                    <span
                      key={n}
                      className="grid h-10 w-10 place-items-center rounded-full border-2 border-paper bg-moss text-sm font-semibold text-white transition duration-300 group-hover:translate-y-[-4px]"
                      style={{ opacity: 1 - i * 0.14, transitionDelay: `${i * 50}ms` }}
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <span className="ml-4 rounded-full border border-ink/15 px-3 py-1 text-xs text-ink/70">Admin</span>
              </div>
            </Spotlight>
          </Reveal>

          {/* Timer */}
          <Reveal delay={80} className="md:col-span-2">
            <Spotlight className={`${card} h-full`}>
              <FiClock className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Timer per tugas</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Catat berapa lama sebuah tugas dikerjakan. Angkanya sama untuk seluruh tim.</p>
              <div aria-hidden className="mt-6 flex items-center gap-3 rounded-2xl border border-ink/10 bg-ink/[0.03] px-4 py-3">
                <span className="live-dot h-2.5 w-2.5 rounded-full bg-moss" />
                <span className="text-2xl font-semibold text-ink"><LiveTimer /></span>
              </div>
            </Spotlight>
          </Reveal>

          {/* Checklist */}
          <Reveal delay={160} className="md:col-span-2">
            <Spotlight className={`${card} h-full`}>
              <FiCheckSquare className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Checklist</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Tugas besar dipecah jadi langkah kecil, progresnya kelihatan sekilas.</p>
              <div aria-hidden className="mt-6 space-y-2.5">
                {['Kumpulkan data', 'Tulis draf', 'Kirim ke tim'].map((l, i) => (
                  <div key={l} className="flex items-center gap-3 text-sm">
                    <span className="box grid h-5 w-5 place-items-center rounded-md border-2 text-white" style={{ animationDelay: `${i * 0.9}s` }}>
                      <FiCheck size={12} className="mark" style={{ animationDelay: `${i * 0.9}s` }} />
                    </span>
                    <span className="lbl" style={{ animationDelay: `${i * 0.9}s` }}>{l}</span>
                  </div>
                ))}
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <div className="fill h-full rounded-full bg-moss" />
                </div>
              </div>
            </Spotlight>
          </Reveal>

          {/* Mode gelap */}
          <Reveal className="md:col-span-6">
            <Spotlight className={`${card} flex flex-col gap-6 md:flex-row md:items-center md:justify-between`}>
              <div className="relative z-10">
                <FiMoon className="text-moss" size={22} />
                <h3 className="mt-4 font-display text-2xl font-semibold">Mode gelap</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/70">Enak dipandang, mau jam dua siang atau jam dua pagi.</p>
              </div>
              <div aria-hidden className="relative z-10 flex items-center gap-3 md:pr-6">
                <FiSun className="text-ink/50" />
                <span className="tgl relative h-8 w-[4.5rem] rounded-full p-1">
                  <span className="knob block h-6 w-6 rounded-full bg-paper shadow-md" />
                </span>
                <FiMoon className="text-ink/50" />
              </div>
              <div aria-hidden className="sweep pointer-events-none absolute inset-0 bg-ink/[0.06]" />
            </Spotlight>
          </Reveal>
        </div>
      </section>

      {/* Cara kerja */}
      <section id="cara" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
        <Reveal>
          <h2 className="mb-14 max-w-xl font-display text-4xl font-semibold tracking-tight md:text-5xl">Tiga langkah, langsung jalan.</h2>
        </Reveal>

        <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <Reveal delay={i * 160}>
                <div className="group relative">
                  <span className="num-outline block font-display text-8xl font-semibold leading-none text-ink/30 transition-all duration-500 group-hover:-translate-y-1 group-hover:text-moss">
                    {i + 1}
                  </span>
                  <div className="mt-4 h-0.5 w-full bg-ink/10">
                    <div className="step-line h-full bg-moss" />
                  </div>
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
          <div className="relative isolate overflow-hidden rounded-[2rem] border-2 border-ink bg-moss px-8 py-14 text-white shadow-[8px_8px_0_0_rgb(var(--ink,20_20_20)/1)] md:px-16 md:py-20">
            <div aria-hidden className="sheen absolute inset-0 -z-10" />
            <div aria-hidden className="cta-a absolute -right-10 -top-16 -z-10 h-80 w-80 rounded-full bg-accent/40 blur-3xl" />
            <div aria-hidden className="cta-b absolute -bottom-24 left-1/4 -z-10 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
            <span aria-hidden className="spin-slow absolute -right-6 -top-6 select-none text-9xl text-white/15">✦</span>
            <span aria-hidden className="spin-slow absolute -bottom-10 left-1/3 select-none text-7xl text-white/10">✦</span>
            <h2 className="relative max-w-2xl font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Siap merapikan hari-harimu?
            </h2>
            <p className="relative mt-4 max-w-md text-white/80">Buat akun, dan folder pribadimu langsung siap.</p>
            <Link
              href={cta}
              className="group relative mt-9 inline-flex items-center gap-2 rounded-2xl border-2 border-ink bg-paper px-6 py-3.5 font-medium text-ink transition duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-[4px_4px_0_0_rgb(var(--ink,20_20_20)/1)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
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
            <Link href="/docs" className="transition hover:text-ink">Panduan</Link>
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