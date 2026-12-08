import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  FiColumns, FiUsers, FiZap, FiClock, FiCheckSquare, FiMoon, FiArrowRight, FiArrowUpRight, FiCheck, FiStar,
  FiMessageCircle, FiBarChart2, FiTag, FiLink, FiLayers, FiDownload, FiBell, FiUserPlus, FiCommand, FiTarget,
  FiTrendingUp, FiCompass, FiChevronDown,
} from 'react-icons/fi';
import { getUid } from '@/lib/auth';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { Reveal, LiveBoard } from '@/components/LandingClient';
import { Spotlight, LiveTimer } from '@/components/LandingFx';
import ViewCounter from '@/components/ViewCounter';

export const dynamic = 'force-dynamic';

const HEADLINE = ['Semua', 'tugas,', 'di', 'satu', 'tempat', 'yang'];

const TICKER = ['Papan', 'Timeline', 'Kalender', 'Laporan waktu', 'Chat grup', 'Timer', 'Mode Fokus', 'Checklist', 'Label', 'Beban kerja', 'Streak', 'Template', 'Asisten AI', 'Impor CSV', 'Ekspor .ics', 'Mode gelap'];

const STEPS = [
  ['Daftar', 'Folder pribadimu langsung siap dipakai.'],
  ['Buat atau gabung tim', 'Bagikan ID atau tautan undangan. Grup publik masuk sekali klik.'],
  ['Tambah tugas', 'Judul, prioritas, tenggat, dan penanggung jawab. Atau minta AI menyusunnya.'],
  ['Pantau dan ngobrol', 'Geser kartu, lihat timeline dan laporan, diskusi lewat Chat.'],
];

// Fitur ringkas: semuanya ada di panduan penggunaan
const MORE: { icon: ReactNode; t: string; d: string }[] = [
  { icon: <FiUsers />, t: 'Tim dengan role', d: 'Admin mengatur anggota dan persetujuan. Grup bisa publik atau privat.' },
  { icon: <FiUserPlus />, t: 'Tautan undangan', d: 'Satu tautan, rekan langsung bergabung atau mengirim permintaan ke admin.' },
  { icon: <FiMessageCircle />, t: 'Chat grup', d: 'Mention @nama, reaksi emoji, balasan, dan status online anggota.' },
  { icon: <FiBarChart2 />, t: 'Beban kerja', d: 'Lihat siapa yang padat: tugas aktif, terlambat, dan waktu tercatat.' },
  { icon: <FiClock />, t: 'Timer per tugas', d: 'Waktu dihitung di server, angkanya sama untuk seluruh tim.' },
  { icon: <FiTarget />, t: 'Mode Fokus', d: 'Pomodoro 25/5, 50/10, atau 15/3. Waktunya masuk ke Laporan.' },
  { icon: <FiCheckSquare />, t: 'Checklist dan subtugas', d: 'Subtugas punya penanggung jawab dan tenggat. Simpan sebagai template.' },
  { icon: <FiTag />, t: 'Label warna', d: 'Tulis #label di judul, tugas langsung terlabel dan bisa disaring.' },
  { icon: <FiLink />, t: 'Tautan dan lampiran', d: 'Tempel tautan Drive, Figma, atau dokumen langsung di kartu tugas.' },
  { icon: <FiLayers />, t: 'Template folder', d: 'Sprint software, konten sosmed, skripsi, atau acara. Tugas contoh sudah terisi.' },
  { icon: <FiBell />, t: 'Pengingat kustom', d: 'Pilih 1, 2, 3, atau 7 hari sebelum tenggat. Notifikasi di aplikasi dan email.' },
  { icon: <FiDownload />, t: 'Impor dan ekspor', d: 'CSV masuk dan keluar, plus berkas .ics untuk Google, Apple, atau Outlook.' },
];

const FAQ = [
  ['Apa bedanya folder pribadi dan folder tim?', 'Folder pribadi dibuat otomatis saat daftar, hanya untukmu, dan tidak bisa dihapus. Folder tim punya anggota, role, dan Chat.'],
  ['Bagaimana cara bergabung ke tim?', 'Pakai ID tim 8 karakter atau tautan undangan. Grup publik langsung masuk, grup privat menunggu persetujuan admin.'],
  ['Apakah perubahan terlihat langsung oleh rekan?', 'Ya. Kartu yang dipindah, pesan Chat, dan status online tersinkron secara langsung tanpa menyegarkan halaman.'],
  ['Fitur AI-nya apa saja?', 'Rencana tugas dari sebuah tujuan, ringkasan Chat grup, saran fokus di halaman Hari Ini, dan Chat AI yang mengetahui tugasmu. Hasilnya saran, jadi periksa dulu sebelum dipakai.'],
  ['Bisa dipakai di ponsel?', 'Bisa. Tampilan menyesuaikan layar, dan kartu dapat dipindah statusnya lewat pilihan di dalam kartu.'],
];

const btn =
  'group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-moss px-7 font-medium text-white shadow-lg shadow-moss/30 ring-1 ring-inset ring-white/15 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-moss/40 active:translate-y-0 active:scale-[.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30';
const ghost = 'rounded-xl px-3.5 py-2 text-sm transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss';
const card =
  'spot group relative h-full overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 transition duration-300 hover:border-moss/40 hover:shadow-[0_20px_50px_-24px_rgb(var(--moss,60_110_80)/.4)] sm:p-6';

const CSS = `
.reveal{opacity:0;transform:translateY(22px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.reveal.is-in{opacity:1;transform:none}

.progress{position:fixed;inset:0 0 auto 0;height:3px;z-index:60;background:linear-gradient(90deg,rgb(var(--moss,60 110 80)),rgb(var(--accent,240 200 90)));transform-origin:0 50%;transform:scaleX(0)}
@supports (animation-timeline:scroll()){
  .progress{animation:grow linear both;animation-timeline:scroll(root)}
  @keyframes grow{to{transform:scaleX(1)}}
  .hdr{animation:hdr linear both;animation-timeline:scroll(root);animation-range:0 140px}
  @keyframes hdr{to{box-shadow:0 14px 40px -16px rgb(0 0 0/.35);border-color:rgb(var(--ink,20 20 20)/.18)}}
}

@keyframes word-in{from{opacity:0;transform:translateY(.5em);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}
.word{display:inline-block;opacity:0;animation:word-in .7s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.hero-in{opacity:0;animation:rise .8s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes shimmer{to{background-position:-200% 0}}
.shine{background-size:200% 100%;animation:shimmer 6s linear infinite}
@keyframes draw{to{stroke-dashoffset:0}}
.squiggle path{stroke-dasharray:320;stroke-dashoffset:320;animation:draw 1.1s 1.2s cubic-bezier(.6,0,.2,1) forwards}

@keyframes drift-a{50%{transform:translate(8%,10%) scale(1.15)}}
@keyframes drift-b{50%{transform:translate(-10%,6%) scale(.9)}}
.aurora-a{animation:drift-a 16s ease-in-out infinite}
.aurora-b{animation:drift-b 20s ease-in-out infinite}
.grid-bg{background-image:linear-gradient(rgb(var(--ink,20 20 20)/.06) 1px,transparent 1px),linear-gradient(90deg,rgb(var(--ink,20 20 20)/.06) 1px,transparent 1px);background-size:40px 40px;mask-image:radial-gradient(ellipse at 50% 20%,#000 10%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 50% 20%,#000 10%,transparent 70%)}

@keyframes float{50%{transform:translateY(-8px)}}
.float{animation:float 7s ease-in-out infinite}
@keyframes chip{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-10px) rotate(1.5deg)}}
.chip-a{animation:chip 6s ease-in-out infinite}
.chip-b{animation:chip 7s ease-in-out -2s infinite}
.chip-c{animation:chip 5.5s ease-in-out -4s infinite}

@keyframes marquee{to{transform:translateX(-50%)}}
.marquee{mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.marquee-track{animation:marquee 45s linear infinite}
.marquee:hover .marquee-track{animation-play-state:paused}

.spot::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .4s;background:radial-gradient(380px circle at var(--mx,50%) var(--my,50%),rgb(var(--moss,60 110 80)/.14),transparent 60%)}
.spot:hover::before{opacity:1}

@keyframes hop{0%,18%{transform:translateX(0)}32%,50%{transform:translateX(112%) rotate(-3deg)}64%,82%{transform:translateX(224%) rotate(2deg)}96%,100%{transform:translateX(0)}}
.hop{animation:hop 9s cubic-bezier(.6,0,.3,1) infinite}
@keyframes cursor-fly{0%{transform:translate(10%,30%)}25%{transform:translate(58%,62%)}50%{transform:translate(78%,18%)}75%{transform:translate(30%,10%)}100%{transform:translate(10%,30%)}}
.cursor-fly{animation:cursor-fly 10s ease-in-out infinite}
@keyframes pulse-dot{0%{box-shadow:0 0 0 0 rgb(var(--moss,60 110 80)/.55)}100%{box-shadow:0 0 0 8px transparent}}
.live-dot{animation:pulse-dot 1.8s ease-out infinite}

@keyframes box-tick{0%,6%{background:transparent;border-color:rgb(var(--ink,20 20 20)/.3)}12%,86%{background:rgb(var(--moss,60 110 80));border-color:rgb(var(--moss,60 110 80))}96%,100%{background:transparent;border-color:rgb(var(--ink,20 20 20)/.3)}}
@keyframes mark-tick{0%,8%{opacity:0;transform:scale(.3)}14%,86%{opacity:1;transform:none}96%,100%{opacity:0;transform:scale(.3)}}
@keyframes lbl-tick{0%,8%{opacity:1;text-decoration-color:transparent}14%,86%{opacity:.5;text-decoration-color:currentColor}96%,100%{opacity:1;text-decoration-color:transparent}}
.box{animation:box-tick 7s ease-in-out infinite}
.mark{animation:mark-tick 7s cubic-bezier(.3,1.6,.5,1) infinite}
.lbl{text-decoration:line-through;animation:lbl-tick 7s ease-in-out infinite}
@keyframes fill{0%{width:8%}50%,86%{width:100%}100%{width:8%}}
.fill{animation:fill 7s ease-in-out infinite}
@keyframes bar-up{from{transform:scaleY(.15)}to{transform:scaleY(1)}}
.is-in .bar{transform-origin:bottom;animation:bar-up .8s cubic-bezier(.2,.8,.2,1) both}

.num-outline{-webkit-text-stroke:1.5px currentColor;color:transparent}
@keyframes grow-line{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.step-line{transform-origin:left;transform:scaleX(0)}
.is-in .step-line{animation:grow-line 1s .3s cubic-bezier(.6,0,.2,1) forwards}

@keyframes cta-a{50%{transform:translate(-12%,10%) scale(1.2)}}
.cta-a{animation:cta-a 12s ease-in-out infinite}
@keyframes spin-slow{to{transform:rotate(360deg)}}
.spin-slow{animation:spin-slow 24s linear infinite}

details[open] summary .chev{transform:rotate(180deg)}
details summary::-webkit-details-marker{display:none}

.grain{background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}

@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important}
  .reveal,.hero-in,.word{opacity:1!important;transform:none!important;filter:none!important}
  .squiggle path{stroke-dashoffset:0}
  .step-line{transform:none}
  .progress{display:none}
}
`;

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <Reveal>
      <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight [text-wrap:balance] sm:text-4xl md:text-5xl">{title}</h2>
      <p className="mt-4 max-w-lg text-ink/70">{sub}</p>
    </Reveal>
  );
}

export default async function Landing() {
  const uid = await getUid();
  const cta = uid ? '/dashboard' : '/register';
  const year = new Date().getFullYear();
  const ticker = [...TICKER, ...TICKER, ...TICKER, ...TICKER];

  return (
    <div className="relative overflow-x-hidden">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div aria-hidden className="progress" />
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-50 opacity-[0.035] mix-blend-multiply dark:mix-blend-screen" />

      {/* Header */}
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className="hdr mx-auto flex max-w-6xl items-center gap-2 rounded-2xl border border-ink/10 bg-paper/70 px-3 py-2 backdrop-blur-xl">
          <Logo />
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <a href="#fitur" className={`hidden sm:block ${ghost}`}>Fitur</a>
            <a href="#cara" className={`hidden sm:block ${ghost}`}>Cara kerja</a>
            <a href="#faq" className={`hidden md:block ${ghost}`}>FAQ</a>
            <Link href="/docs" className={`hidden md:block ${ghost}`}>Panduan</Link>
            <ThemeToggle />
            {!uid && <Link href="/login" className={ghost}>Masuk</Link>}
            <Link href={cta} className="rounded-xl bg-ink px-4 py-2 font-medium text-paper transition duration-300 hover:bg-moss focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30">
              {uid ? 'Buka dashboard' : 'Daftar'}
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-28 lg:pt-24">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[640px]">
          <div className="grid-bg absolute inset-0" />
          <div className="aurora-a absolute left-[-6%] top-[8%] h-72 w-72 rounded-full bg-moss/25 blur-3xl" />
          <div className="aurora-b absolute right-[2%] top-0 h-80 w-80 rounded-full bg-accent/40 blur-3xl" />
        </div>

        <div className="space-y-6 sm:space-y-7">
          <p className="hero-in inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper/70 py-1.5 pl-2.5 pr-4 text-sm text-ink/70 backdrop-blur">
            <span className="live-dot h-2.5 w-2.5 rounded-full bg-moss" />
            Untuk sendiri, maupun bersama tim
          </p>

          <h1 className="font-display text-[2.6rem] font-semibold leading-[1.04] tracking-tight [text-wrap:balance] sm:text-6xl xl:text-7xl">
            {HEADLINE.map((w, i) => (
              <span key={w + i} className="word mr-[0.22em]" style={{ animationDelay: `${120 + i * 80}ms` }}>{w}</span>
            ))}
            <span className="word relative" style={{ animationDelay: `${120 + HEADLINE.length * 80}ms` }}>
              <span className="shine bg-gradient-to-r from-moss via-accent to-moss bg-clip-text italic text-transparent">tenang</span>
              <svg className="squiggle absolute -bottom-2 left-0 w-full text-moss" viewBox="0 0 200 14" fill="none" preserveAspectRatio="none" aria-hidden>
                <path d="M2 9c18-8 30 6 48-1s30-7 48 0 30 6 48-1 36-5 52 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
            <span className="word" style={{ animationDelay: `${120 + (HEADLINE.length + 1) * 80}ms` }}>.</span>
          </h1>

          <p className="hero-in max-w-md text-base leading-relaxed text-ink/70 sm:text-lg" style={{ animationDelay: '800ms' }}>
            Atur pekerjaan lewat papan, timeline, dan kalender. Catat waktu, kerja bareng tim secara real-time, dan minta AI menyusun rencananya.
          </p>

          <div className="hero-in flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5" style={{ animationDelay: '950ms' }}>
            <Link href={cta} className={btn}>
              <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <span className="relative">{uid ? 'Buka dashboard' : 'Mulai sekarang'}</span>
              <FiArrowRight className="relative transition-transform group-hover:translate-x-1" />
            </Link>
            {!uid && <Link href="/login" className="text-center text-sm underline decoration-ink/30 underline-offset-4 transition hover:decoration-moss sm:text-left">Sudah punya akun</Link>}
          </div>

          <ul className="hero-in flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink/65" style={{ animationDelay: '1100ms' }}>
            {['Folder pribadi langsung siap', 'Tersinkron real-time', 'Mode terang dan gelap'].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><FiCheck className="text-moss" aria-hidden />{t}</li>
            ))}
          </ul>
        </div>

        <div className="hero-in" style={{ animationDelay: '450ms' }}>
          <div className="float relative">
            <div aria-hidden className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-moss/25 via-transparent to-accent/40 blur-2xl" />
            <LiveBoard />
            <span aria-hidden className="chip-a absolute -left-5 top-10 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-paper/85 px-3 py-2 text-xs font-medium shadow-lg backdrop-blur md:flex"><FiCheck className="text-moss" />Selesai tepat waktu</span>
            <span aria-hidden className="chip-b absolute -right-4 bottom-14 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-paper/85 px-3 py-2 text-xs font-medium shadow-lg backdrop-blur md:flex"><FiClock className="text-moss" /><LiveTimer start={5421} /></span>
            <span aria-hidden className="chip-c absolute -right-2 -top-3 hidden items-center gap-2 rounded-full border border-ink/10 bg-paper/85 px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur md:flex"><span className="live-dot h-2 w-2 rounded-full bg-moss" />Rina sedang online</span>
          </div>
        </div>
      </section>

      {/* Ticker */}
      <div className="border-y border-ink/10 bg-ink/[0.025] py-4" aria-hidden>
        <div className="marquee overflow-hidden">
          <div className="marquee-track flex w-max gap-3 whitespace-nowrap">
            {ticker.map((t, i) => (
              <span key={i} className="flex items-center gap-2.5 rounded-full border border-ink/10 bg-paper/60 px-4 py-1.5 text-sm font-medium text-ink/55">
                <span className="h-1.5 w-1.5 rounded-full bg-moss/60" />{t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Fitur utama */}
      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-24">
        <Head title="Semua yang dibutuhkan tim kecil, dalam satu tempat." sub="Dari mengatur tugas sampai ngobrol dan merangkum, tanpa berpindah aplikasi." />

        <div className="mt-10 grid gap-4 md:grid-cols-12">
          {/* Empat tampilan */}
          <Reveal className="md:col-span-8">
            <Spotlight className={card}>
              <FiColumns className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Papan, timeline, kalender, laporan</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/70">Satu pekerjaan, empat cara melihatnya: kolom status, bar jadwal, kalender bulanan, dan laporan waktu yang bisa diekspor.</p>
              <div aria-hidden className="mt-5 flex flex-wrap gap-1.5">
                {['Papan', 'Timeline', 'Kalender', 'Laporan'].map((v, i) => (
                  <span key={v} className={`rounded-full px-3 py-1 text-xs font-medium ${i === 0 ? 'bg-moss text-white' : 'bg-ink/5 text-ink/60'}`}>{v}</span>
                ))}
              </div>
              <div aria-hidden className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-ink/10 bg-ink/[0.03] p-2.5 sm:gap-3 sm:p-3">
                {['Akan dikerjakan', 'Sedang berjalan', 'Selesai'].map((c, i) => (
                  <div key={c} className="relative min-h-[104px] overflow-hidden rounded-xl bg-paper/70 p-2">
                    <p className="mb-2 truncate text-[11px] font-medium text-ink/50 sm:text-xs">{c}</p>
                    <div className="mb-1.5 h-5 rounded-md bg-ink/10" style={{ width: `${70 - i * 12}%` }} />
                    <div className="h-5 rounded-md bg-ink/10" style={{ width: `${45 + i * 15}%` }} />
                    {i === 0 && <div className="hop absolute inset-x-2 bottom-2 flex h-8 items-center rounded-lg bg-accent px-2 text-xs font-medium text-ink shadow-md">Susun laporan</div>}
                  </div>
                ))}
              </div>
            </Spotlight>
          </Reveal>

          {/* Real-time */}
          <Reveal delay={80} className="md:col-span-4">
            <Spotlight className={card}>
              <FiZap className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Real-time</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Rekan memindahkan kartu, layarmu ikut berubah. Tanpa tombol refresh, dengan status online anggota.</p>
              <div aria-hidden className="relative mt-5 h-32 overflow-hidden rounded-2xl border border-ink/10 bg-ink/[0.03]">
                <div className="absolute left-3 top-3 h-6 w-24 rounded-md bg-ink/10" />
                <div className="absolute bottom-3 left-3 h-6 w-16 rounded-md bg-ink/10" />
                <div className="cursor-fly absolute left-0 top-0">
                  <svg width="18" height="18" viewBox="0 0 24 24" className="text-moss" fill="currentColor"><path d="M4 2l16 9-7 2-3 7z" /></svg>
                  <span className="ml-3 rounded-full bg-moss px-2 py-0.5 text-[11px] font-medium text-white">Rina</span>
                </div>
              </div>
            </Spotlight>
          </Reveal>

          {/* Asisten AI */}
          <Reveal className="md:col-span-7">
            <Spotlight className={card}>
              <FiStar className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Asisten AI</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/70">Tulis tujuanmu, AI menyusun tugas, prioritas, label, checklist, dan tenggat. Ada juga ringkasan Chat grup, saran fokus harian, dan Chat AI yang mengenal tugasmu.</p>
              <div aria-hidden className="mt-5 space-y-2 rounded-2xl border border-ink/10 bg-ink/[0.03] p-3">
                <div className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-sm shadow-sm"><FiStar className="shrink-0 text-accent" />Siapkan seminar proposal skripsi</div>
                {[['Susun bab 1 sampai 3', 'Tinggi', 'bg-rose-500/10 text-rose-600 dark:text-rose-400'], ['Kumpulkan referensi', 'Sedang', 'bg-amber-500/10 text-amber-700 dark:text-amber-400'], ['Latihan presentasi', 'Rendah', 'bg-moss/10 text-moss']].map(([l, p, c]) => (
                  <div key={l} className="flex items-center gap-3 rounded-xl bg-paper/70 px-3 py-2 text-sm">
                    <span className="h-4 w-4 shrink-0 rounded border-2 border-ink/25" />
                    <span className="min-w-0 flex-1 truncate">{l}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${c}`}>{p}</span>
                  </div>
                ))}
              </div>
            </Spotlight>
          </Reveal>

          {/* Streak */}
          <Reveal delay={80} className="md:col-span-5">
            <Spotlight className={card}>
              <FiTrendingUp className="text-moss" size={22} />
              <h3 className="mt-4 font-display text-2xl font-semibold">Hari Ini, streak, dan lencana</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">Semua tugasmu dari semua folder dalam satu halaman. Selesaikan minimal satu tugas per hari untuk menjaga streak.</p>
              <div aria-hidden className="mt-5 rounded-2xl border border-ink/10 bg-ink/[0.03] p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/20 text-2xl">🔥</span>
                  <p className="font-display text-3xl font-semibold leading-none">7<span className="ml-1 text-sm font-normal text-ink/50">hari</span></p>
                </div>
                <div className="mt-4 flex h-14 items-end gap-1.5">
                  {[30, 55, 40, 75, 60, 90, 100].map((h, i) => <span key={i} className="bar flex-1 rounded-md bg-moss" style={{ height: `${h}%`, animationDelay: `${i * 70}ms`, opacity: 0.45 + i * 0.09 }} />)}
                </div>
              </div>
            </Spotlight>
          </Reveal>
        </div>

        {/* Fitur ringkas */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MORE.map((f, i) => (
            <Reveal key={f.t} delay={(i % 3) * 70}>
              <Spotlight className={card}>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-moss/10 text-moss [&>svg]:h-[18px] [&>svg]:w-[18px]">{f.icon}</span>
                <h3 className="mt-4 font-display text-lg font-semibold">{f.t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{f.d}</p>
              </Spotlight>
            </Reveal>
          ))}
        </div>

        {/* Praktis */}
        <Reveal className="mt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {([
              [FiCommand, 'Palet perintah', 'Tekan Ctrl atau ⌘ + K untuk mencari folder, tugas, dan perintah.'],
              [FiCompass, 'Jelajahi grup publik', 'Temukan komunitas terbuka dan gabung sekali klik, tanpa ID.'],
              [FiMoon, 'Mode gelap', 'Terang, gelap, atau mengikuti sistem. Enak dipandang jam dua pagi.'],
            ] as const).map(([I, t, d]) => (
              <div key={t} className="flex items-start gap-3 rounded-2xl border border-ink/10 bg-ink/[0.025] p-4">
                <I className="mt-0.5 shrink-0 text-moss" size={20} aria-hidden />
                <div><p className="font-medium">{t}</p><p className="mt-0.5 text-sm text-ink/65">{d}</p></div>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Cara kerja */}
      <section id="cara" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
        <Reveal><h2 className="mb-12 max-w-xl font-display text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">Empat langkah, langsung jalan.</h2></Reveal>
        <ol className="grid gap-10 sm:grid-cols-2 md:gap-8 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <Reveal delay={i * 120}>
                <div className="group relative">
                  <span className="num-outline block font-display text-7xl font-semibold leading-none text-ink/30 transition-all duration-500 group-hover:-translate-y-1 group-hover:text-moss sm:text-8xl">{i + 1}</span>
                  <div className="mt-4 h-0.5 w-full bg-ink/10"><div className="step-line h-full bg-moss" /></div>
                  <h3 className="mt-5 font-display text-xl font-semibold">{t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{d}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-16">
        <Reveal><h2 className="mb-8 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Pertanyaan umum</h2></Reveal>
        <div className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/10 bg-card">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium transition hover:bg-ink/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-moss">
                {q}
                <FiChevronDown className="chev shrink-0 text-ink/50 transition-transform duration-300" aria-hidden />
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-ink/70">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-5 text-sm text-ink/60">Butuh detail lengkap? Baca <Link href="/docs" className="font-medium text-moss underline-offset-4 hover:underline">panduan penggunaan</Link>.</p>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-[2rem] bg-moss px-6 py-12 text-white sm:px-10 md:px-16 md:py-20">
            <div aria-hidden className="grid-bg absolute inset-0 -z-10 opacity-40 invert" />
            <div aria-hidden className="cta-a absolute -right-10 -top-16 -z-10 h-80 w-80 rounded-full bg-accent/40 blur-3xl" />
            <span aria-hidden className="spin-slow absolute -right-6 -top-6 select-none text-9xl text-white/15">✦</span>
            <h2 className="relative max-w-2xl font-display text-3xl font-semibold leading-[1.08] tracking-tight [text-wrap:balance] sm:text-5xl md:text-6xl">Siap merapikan hari-harimu?</h2>
            <p className="relative mt-4 max-w-md text-white/80">Buat akun, dan folder pribadimu langsung siap.</p>
            <Link href={cta} className="group relative mt-8 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-paper px-6 font-medium text-ink shadow-lg transition duration-300 hover:-translate-y-0.5 hover:bg-accent active:scale-[.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
              {uid ? 'Buka dashboard' : 'Daftar sekarang'}
              <FiArrowUpRight className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="mt-4 border-t border-ink/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2"><Logo /><p className="text-sm text-ink/60">Daftar tugas untuk pribadi dan tim.</p></div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/70">
            <a href="#fitur" className="transition hover:text-ink">Fitur</a>
            <a href="#cara" className="transition hover:text-ink">Cara kerja</a>
            <a href="#faq" className="transition hover:text-ink">FAQ</a>
            <Link href="/docs" className="transition hover:text-ink">Panduan</Link>
            <Link href={uid ? '/dashboard' : '/login'} className="transition hover:text-ink">{uid ? 'Dashboard' : 'Masuk'}</Link>
          </nav>
        </div>
        <div className="border-t border-ink/10 px-4 py-5 text-center text-sm text-ink/60">
          Copyright © {year}{' '}
          <a href="https://mfikria.vercel.app" target="_blank" rel="noopener noreferrer" className="font-medium text-moss underline-offset-4 hover:underline">mfikria</a>.{' '}Semua hak dilindungi.
          <div><ViewCounter /></div>
        </div>
      </footer>
    </div>
  );
}