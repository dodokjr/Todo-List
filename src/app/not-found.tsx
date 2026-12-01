import Link from 'next/link';
import { FiArrowLeft, FiHome, FiSearch, FiCheck, FiSun, FiMessageCircle, FiBookOpen } from 'react-icons/fi';
import Logo from '@/components/Logo';

export const metadata = { title: 'Halaman tidak ditemukan · TodoFlow' };

const CSS = `
@keyframes nf-rise{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
.nf-rise{opacity:0;animation:nf-rise .8s cubic-bezier(.2,.8,.2,1) forwards}

@keyframes nf-drop{0%{opacity:0;transform:translateY(-70px) scale(.7) rotate(-12deg)}60%{opacity:1;transform:translateY(8px) scale(1.05) rotate(3deg)}100%{opacity:1;transform:none}}
.nf-drop{opacity:0;animation:nf-drop .9s cubic-bezier(.34,1.4,.64,1) forwards}

@keyframes nf-shine{to{background-position:-200% 0}}
.nf-shine{background-size:200% 100%;animation:nf-shine 6s linear infinite}

/* latar */
@keyframes nf-drift-a{50%{transform:translate(8%,10%) scale(1.15)}}
@keyframes nf-drift-b{50%{transform:translate(-10%,6%) scale(.9)}}
.nf-a{animation:nf-drift-a 16s ease-in-out infinite}
.nf-b{animation:nf-drift-b 20s ease-in-out infinite}
.nf-grid{background-image:linear-gradient(rgb(var(--ink,20 20 20)/.07) 1px,transparent 1px),linear-gradient(90deg,rgb(var(--ink,20 20 20)/.07) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(ellipse at 50% 45%,#000 5%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 50% 45%,#000 5%,transparent 70%)}

/* kartu tugas yang "tersesat" */
@keyframes nf-card{0%,100%{transform:translateY(0) rotate(var(--r,0deg))}50%{transform:translateY(-14px) rotate(calc(var(--r,0deg) + 3deg))}}
.nf-card{animation:nf-card 7s ease-in-out infinite}

/* angka 0: cincin berputar + kaca pembesar memindai */
@keyframes nf-spin{to{transform:rotate(360deg)}}
.nf-ring{animation:nf-spin 18s linear infinite}
@keyframes nf-scan{0%{transform:translate(-14px,-6px) rotate(-8deg)}25%{transform:translate(12px,-14px) rotate(6deg)}50%{transform:translate(16px,10px) rotate(-4deg)}75%{transform:translate(-10px,14px) rotate(8deg)}100%{transform:translate(-14px,-6px) rotate(-8deg)}}
.nf-scan{animation:nf-scan 6s ease-in-out infinite}
@keyframes nf-ping{0%{transform:scale(.9);opacity:.6}100%{transform:scale(1.5);opacity:0}}
.nf-ping{animation:nf-ping 2.4s ease-out infinite}

/* checklist pencarian */
@keyframes nf-box{from{background:transparent;border-color:rgb(var(--ink,20 20 20)/.3)}to{background:rgb(var(--moss,60 110 80));border-color:rgb(var(--moss,60 110 80))}}
@keyframes nf-mark{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}
@keyframes nf-strike{from{opacity:1}to{opacity:.5}}
.nf-box{animation:nf-box .35s ease forwards}
.nf-mark{opacity:0;animation:nf-mark .4s cubic-bezier(.3,1.6,.5,1) forwards}
.nf-done{animation:nf-strike .35s ease forwards;text-decoration:line-through;text-decoration-color:rgb(var(--ink,20 20 20)/.4)}
@keyframes nf-dot{0%,80%,100%{opacity:.2}40%{opacity:1}}
.nf-dot{animation:nf-dot 1.2s infinite}

@media (prefers-reduced-motion:reduce){
  .nf-rise,.nf-drop,.nf-mark{opacity:1;animation:none}
  .nf-box{animation:none;background:rgb(var(--moss,60 110 80));border-color:rgb(var(--moss,60 110 80))}
  .nf-done{animation:none;opacity:.5}
  .nf-shine,.nf-a,.nf-b,.nf-card,.nf-ring,.nf-scan,.nf-ping,.nf-dot{animation:none!important}
}
`;

const CHECKS: [string, number][] = [
  ['Memeriksa alamat tautan', 1.3],
  ['Memeriksa keanggotaan grup', 2.1],
];

const LINKS = [
  { href: '/dashboard/hari-ini', label: 'Hari Ini', Icon: FiSun },
  { href: '/dashboard/chat/ai', label: 'Chat AI', Icon: FiMessageCircle },
  { href: '/docs', label: 'Panduan', Icon: FiBookOpen },
] as const;

const chipCls =
  'inline-flex min-h-10 items-center gap-2 rounded-full border border-ink/10 bg-paper/70 px-4 text-sm text-ink/70 backdrop-blur transition duration-200 hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50';

export default function NotFound() {
  return (
    <main className="relative isolate grid min-h-screen place-items-center overflow-hidden px-5 py-14 sm:px-6">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Latar */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="nf-grid absolute inset-0" />
        <div className="nf-a absolute -right-16 -top-20 h-80 w-80 rounded-full bg-moss/25 blur-3xl" />
        <div className="nf-b absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
      </div>

      {/* Kartu tugas yang tersesat (hanya layar lebar) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 hidden lg:block">
        {[
          { c: 'left-[8%] top-[22%]', r: '-6deg', t: 'Susun laporan', d: '0s' },
          { c: 'right-[8%] top-[30%]', r: '5deg', t: 'Balas pesan tim', d: '-2s' },
          { c: 'left-[14%] bottom-[16%]', r: '4deg', t: 'Kirim draf', d: '-4s' },
          { c: 'right-[13%] bottom-[14%]', r: '-5deg', t: 'Review desain', d: '-1s' },
        ].map((k) => (
          <div key={k.t} className={`nf-card absolute ${k.c} flex items-center gap-2.5 rounded-2xl border border-ink/10 bg-card/80 px-3.5 py-2.5 text-sm shadow-lg shadow-black/5 backdrop-blur`} style={{ ['--r' as string]: k.r, animationDelay: k.d }}>
            <span className="h-4 w-4 rounded border-2 border-ink/25" />
            {k.t}
          </div>
        ))}
      </div>

      <div className="relative z-10 flex w-full max-w-lg flex-col items-center text-center">
        <div className="nf-rise"><Logo href="/dashboard" /></div>

        {/* 404 */}
        <div className="mt-8 flex items-center justify-center gap-1 font-display text-[clamp(6.5rem,26vw,10rem)] font-semibold leading-none tracking-tight sm:gap-3" aria-hidden>
          <span className="nf-drop" style={{ animationDelay: '100ms' }}>
            <span className="nf-shine bg-gradient-to-r from-moss via-accent to-moss bg-clip-text text-transparent">4</span>
          </span>
          <span className="nf-drop" style={{ animationDelay: '230ms' }}>
            <span className="relative grid h-[0.78em] w-[0.78em] place-items-center">
              <span className="nf-ping absolute inset-0 rounded-full border-2 border-moss/40" />
              <svg viewBox="0 0 100 100" className="nf-ring absolute inset-0 h-full w-full text-moss/50">
                <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="4 9" strokeLinecap="round" />
              </svg>
              <span className="absolute inset-[12%] rounded-full bg-moss/10 ring-1 ring-moss/20" />
              <FiSearch className="nf-scan relative h-[38%] w-[38%] text-moss" />
            </span>
          </span>
          <span className="nf-drop" style={{ animationDelay: '360ms' }}>
            <span className="nf-shine bg-gradient-to-r from-accent via-moss to-accent bg-clip-text text-transparent">4</span>
          </span>
        </div>

        <h1 className="nf-rise mt-6 font-display text-3xl font-semibold tracking-tight [text-wrap:balance] sm:text-4xl" style={{ animationDelay: '480ms' }}>
          Halaman tidak ditemukan
        </h1>
        <p className="nf-rise mt-3 max-w-sm text-ink/65" style={{ animationDelay: '560ms' }}>
          Tautannya mungkin salah, grup ini sudah dihapus, atau kamu bukan anggotanya. Kalau grupnya privat, minta ID tim ke admin.
        </p>

        {/* Checklist pencarian */}
        <div className="nf-rise mt-6 w-full max-w-xs rounded-2xl border border-ink/10 bg-card/80 p-4 text-left shadow-lg shadow-black/5 backdrop-blur" style={{ animationDelay: '650ms' }} role="status" aria-label="Hasil pemeriksaan">
          <ul className="space-y-2.5 text-sm">
            {CHECKS.map(([t, d]) => (
              <li key={t} className="flex items-center gap-3">
                <span className="nf-box grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 border-ink/30 text-white" style={{ animationDelay: `${d}s` }}>
                  <FiCheck size={12} strokeWidth={3} className="nf-mark" style={{ animationDelay: `${d}s` }} />
                </span>
                <span className="nf-done" style={{ animationDelay: `${d}s` }}>{t}</span>
              </li>
            ))}
            <li className="flex items-center gap-3">
              <span className="h-5 w-5 shrink-0 rounded-md border-2 border-dashed border-ink/30" />
              <span className="text-ink/70">
                Menemukan halaman ini
                <span aria-hidden className="ml-0.5 inline-flex gap-0.5 align-middle">
                  {[0, 1, 2].map((i) => <i key={i} className="nf-dot h-1 w-1 rounded-full bg-ink/60 not-italic" style={{ animationDelay: `${i * 0.2}s` }} />)}
                </span>
              </span>
            </li>
          </ul>
        </div>

        <div className="nf-rise mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center" style={{ animationDelay: '750ms' }}>
          <Link
            href="/dashboard"
            className="group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-moss px-6 text-sm font-medium text-white shadow-lg shadow-moss/30 ring-1 ring-inset ring-white/15 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-moss/40 active:translate-y-0 active:scale-[.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
          >
            <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <FiHome size={16} className="relative transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
            <span className="relative">Ke Beranda</span>
          </Link>
          <Link
            href="/"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink/15 px-6 text-sm font-medium text-ink/70 transition duration-300 hover:-translate-y-0.5 hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:translate-y-0 active:scale-[.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
          >
            <FiArrowLeft size={16} className="transition-transform duration-300 group-hover:-translate-x-1" />
            Halaman utama
          </Link>
        </div>

        <nav aria-label="Pintasan" className="nf-rise mt-6 flex flex-wrap items-center justify-center gap-2" style={{ animationDelay: '850ms' }}>
          <span className="mr-1 text-sm text-ink/50">Atau coba:</span>
          {LINKS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={chipCls}><Icon size={14} aria-hidden />{label}</Link>
          ))}
        </nav>
      </div>
    </main>
  );
}