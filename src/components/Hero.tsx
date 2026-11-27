'use client';
import { useEffect, useState, type MouseEvent } from 'react';
import { FiAlertTriangle, FiClock, FiFlag, FiUser, FiUsers } from 'react-icons/fi';
import type { T } from './t';

const D = 86400000;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pad = (n: number) => String(n).padStart(2, '0');
// Tenggat berlaku sampai akhir hari (waktu lokal)
const endOf = (due: string) => new Date(`${due}T23:59:59`).getTime();
const startOf = (s: string) => new Date(`${s}T00:00:00`).getTime();
const short = (s: string) => { const d = new Date(`${s}T00:00:00`); return `${d.getDate()} ${BLN[d.getMonth()]}`; };
const greet = (h: number) => (h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam');

const TONE = {
  ok: { text: 'text-moss', bar: 'bg-moss', soft: 'bg-moss/10', line: 'border-moss/30', label: 'Masih aman' },
  warn: { text: 'text-accent', bar: 'bg-accent', soft: 'bg-accent/10', line: 'border-accent/40', label: 'Segera selesaikan' },
  late: { text: 'text-rose-500', bar: 'bg-rose-500', soft: 'bg-rose-500/10', line: 'border-rose-500/40', label: 'Hampir habis' },
} as const;

const CSS = `
@keyframes hx-rise{from{opacity:0;transform:translateY(20px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
.hx-rise{opacity:0;animation:hx-rise .8s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes hx-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.hx-fade{animation:hx-fade .45s ease both}
@keyframes hx-pop{0%{transform:scale(0) rotate(-25deg)}60%{transform:scale(1.25) rotate(5deg)}100%{transform:none}}
.hx-pop{animation:hx-pop .5s cubic-bezier(.34,1.56,.64,1) both}
@keyframes hx-float{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-18px,14px) scale(1.12)}}
.hx-float{animation:hx-float 10s ease-in-out infinite}
@keyframes hx-tick{from{opacity:0;transform:translateY(-45%);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}
.hx-tick{display:inline-block;animation:hx-tick .35s cubic-bezier(.2,.8,.2,1) both}
@keyframes hx-sheen{from{transform:translateX(-120%)}to{transform:translateX(320%)}}
.hx-sheen{animation:hx-sheen 2.6s ease-in-out infinite}
@keyframes hx-urgent{0%,100%{box-shadow:0 0 0 0 rgb(244 63 94/.0)}50%{box-shadow:0 0 0 4px rgb(244 63 94/.18)}}
.hx-urgent{animation:hx-urgent 1.6s ease-in-out infinite}
@keyframes hx-blink{50%{opacity:.25}}
.hx-blink{animation:hx-blink 1s steps(1) infinite}
@keyframes hx-ring{0%{transform:scale(.9);opacity:.6}100%{transform:scale(1.6);opacity:0}}
.hx-ring{animation:hx-ring 2.2s ease-out infinite}
.hx-dots{background-image:radial-gradient(rgb(var(--ink,20 20 20)/.12) 1px,transparent 1px);background-size:20px 20px;mask-image:radial-gradient(ellipse at 90% 0%,#000 10%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 90% 0%,#000 10%,transparent 70%)}
@media (prefers-reduced-motion:reduce){
  .hx-rise{opacity:1;animation:none;filter:none}
  .hx-fade,.hx-pop,.hx-float,.hx-tick,.hx-sheen,.hx-urgent,.hx-blink,.hx-ring{animation:none!important}
}
`;

function Unit({ v, l, cls, urgent }: { v: number; l: string; cls: string; urgent: boolean }) {
  return (
    <div
      className={`relative grid min-w-0 place-items-center overflow-hidden rounded-2xl border bg-gradient-to-b from-card/90 to-ink/[0.03] px-1 py-3 backdrop-blur transition-colors duration-500 ${cls} ${urgent ? 'hx-urgent' : ''}`}
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-current to-transparent opacity-40" />
      <span key={v} className="hx-tick font-mono text-2xl font-semibold tabular-nums sm:text-3xl">{pad(v)}</span>
      <span className="mt-0.5 text-[11px] text-ink/50">{l}</span>
    </div>
  );
}

type Props = {
  name: string;
  team: boolean;
  live: boolean;
  tasks: T[];
  doneKey: string;
  actions?: React.ReactNode;
};

export default function Hero({ name, team, live, tasks, doneKey, actions }: Props) {
  const [now, setNow] = useState<number | null>(null); // null sampai mount, supaya tidak mismatch saat hydrasi
  const [pick, setPick] = useState<string | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  const ready = now !== null;
  const n = now ?? 0;
  const d = new Date(n);

  const open = tasks.filter((t) => t.status !== doneKey && t.due);
  const upcoming = open.filter((t) => endOf(t.due) >= n).sort((a, b) => a.due.localeCompare(b.due));
  const overdue = open.filter((t) => endOf(t.due) < n).length;
  const target = upcoming.find((t) => t.id === pick) ?? upcoming[0];

  let left = 0, pct = 0, tone: keyof typeof TONE = 'ok';
  if (target) {
    const end = endOf(target.due);
    const start = target.start ? Math.min(startOf(target.start), end - D) : end - 7 * D;
    left = Math.max(0, end - n);
    pct = Math.min(100, Math.max(0, ((n - start) / (end - start)) * 100));
    tone = left < D ? 'late' : left < 3 * D ? 'warn' : 'ok';
  }
  const T_ = TONE[tone];
  const dd = Math.floor(left / D);
  const hh = Math.floor((left % D) / 3600000);
  const mm = Math.floor((left % 3600000) / 60000);
  const ss = Math.floor((left % 60000) / 1000);

  const rel = (t: T) => {
    const x = Math.floor((endOf(t.due) - n) / D);
    return x <= 0 ? 'Hari ini' : x === 1 ? 'Besok' : `${x} hari`;
  };

  // Cincin detik & progres hari ini
  const sec = d.getSeconds();
  const C = 2 * Math.PI * 15;
  const dayPct = ((d.getHours() * 3600 + d.getMinutes() * 60 + sec) / 86400) * 100;

  const onMove = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <header
      onMouseMove={onMove}
      className="hx-rise group relative isolate overflow-hidden rounded-[2rem] border border-ink/10 bg-gradient-to-br from-moss/15 via-card to-accent/10 p-4 shadow-[0_18px_50px_-24px] shadow-black/40 sm:p-6"
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Latar bergerak */}
      <div aria-hidden className="hx-dots absolute inset-0 -z-10" />
      <div aria-hidden className="hx-float pointer-events-none absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-moss/25 blur-3xl" />
      <div aria-hidden className="hx-float pointer-events-none absolute -bottom-24 -left-10 -z-10 h-56 w-56 rounded-full bg-accent/25 blur-3xl [animation-delay:-4s]" />
      <div aria-hidden className="hx-float pointer-events-none absolute left-1/2 top-1/3 -z-10 h-40 w-40 rounded-full bg-sky-500/10 blur-3xl [animation-delay:-7s]" />
      {/* Cahaya mengikuti kursor */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: 'radial-gradient(420px circle at var(--mx,50%) var(--my,50%),rgb(var(--moss,60 110 80)/.14),transparent 60%)' }}
      />

      <div className="relative space-y-5">
        {/* Baris atas: identitas + aksi */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-moss/15 text-moss ring-1 ring-moss/20 transition duration-300 hover:-rotate-6 hover:scale-110">
            {live && <span aria-hidden className="hx-ring absolute inset-0 rounded-2xl ring-2 ring-moss/40" />}
            {team ? <FiUsers size={20} /> : <FiUser size={20} />}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight sm:text-3xl">{name}</h1>
            <p className="flex items-center gap-1.5 text-xs text-ink/50" title={live ? 'Terhubung real-time' : 'Menyambung ulang...'}>
              <span className="relative flex h-1.5 w-1.5">
                {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss opacity-60" />}
                <span className={`relative inline-flex h-1.5 w-1.5 rounded-full transition-colors ${live ? 'bg-moss' : 'bg-ink/30'}`} />
              </span>
              {live ? 'Tersinkron langsung' : 'Menyambung ulang...'}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">{actions}</div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* Jam & tanggal sekarang */}
          <div className="hx-rise rounded-3xl border border-ink/10 bg-card/70 p-4 backdrop-blur-xl transition duration-300 hover:border-moss/30 sm:p-5" style={{ animationDelay: '80ms' }}>
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 shrink-0" aria-hidden>
                <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3" className="stroke-ink/10" />
                  <circle
                    cx="18" cy="18" r="15" fill="none" strokeWidth="3" strokeLinecap="round"
                    className="stroke-moss"
                    strokeDasharray={C}
                    strokeDashoffset={ready ? C * (1 - sec / 60) : C}
                    style={{ transition: sec === 0 ? 'none' : 'stroke-dashoffset 1s linear' }}
                  />
                </svg>
                <FiClock size={14} className="absolute inset-0 m-auto text-moss" />
              </div>
              <p className="text-xs text-ink/55">{ready ? greet(d.getHours()) : 'Memuat waktu...'}</p>
            </div>

            <p className="mt-3 flex items-baseline font-mono text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl" aria-live="off">
              {ready ? (
                <>
                  <span>{pad(d.getHours())}</span>
                  <span className="hx-blink mx-0.5 text-moss">:</span>
                  <span>{pad(d.getMinutes())}</span>
                  <span className="hx-blink mx-0.5 text-moss">:</span>
                  <span key={sec} className="hx-tick text-ink/55">{pad(sec)}</span>
                </>
              ) : (
                <span className="text-ink/20">--:--:--</span>
              )}
            </p>
            <p className="mt-2 text-sm text-ink/70">
              {ready ? `${HARI[d.getDay()]}, ${d.getDate()} ${NAMA[d.getMonth()]} ${d.getFullYear()}` : '\u00A0'}
            </p>

            {/* Progres hari ini */}
            <div className="mt-4 space-y-1.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div className="h-full rounded-full bg-gradient-to-r from-moss to-accent transition-[width] duration-1000 ease-linear" style={{ width: `${ready ? dayPct : 0}%` }} />
              </div>
              <p className="text-[11px] text-ink/50">{ready ? `${Math.round(dayPct)}% hari ini sudah berlalu` : '\u00A0'}</p>
            </div>
          </div>

          {/* Hitung mundur ke tenggat */}
          <div className="hx-rise rounded-3xl border border-ink/10 bg-card/70 p-4 backdrop-blur-xl transition duration-300 hover:border-moss/30 sm:p-5" style={{ animationDelay: '160ms' }}>
            {!ready ? (
              <div className="h-32 animate-pulse rounded-xl bg-ink/5" />
            ) : !target ? (
              <div className="grid h-full min-h-32 place-items-center gap-1 text-center">
                <span className="hx-pop grid h-11 w-11 place-items-center rounded-2xl bg-moss/10 text-moss"><FiFlag size={20} /></span>
                <p className="font-medium">Tidak ada tenggat yang berjalan</p>
                <p className="text-sm text-ink/60">
                  {overdue ? `${overdue} tugas sudah lewat tenggat.` : 'Tambahkan tugas dengan tenggat untuk memulai hitung mundur.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div key={target.id} className="hx-fade min-w-0">
                    <p className="text-xs text-ink/50">Menuju tenggat</p>
                    <p className="truncate font-medium" title={target.title}>{target.title}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-500 ${T_.soft} ${T_.text}`}>
                    {T_.label}
                  </span>
                </div>

                <div className={`grid grid-cols-4 gap-2 ${T_.text}`}>
                  <Unit v={dd} l="hari" cls={T_.line} urgent={false} />
                  <Unit v={hh} l="jam" cls={T_.line} urgent={false} />
                  <Unit v={mm} l="menit" cls={T_.line} urgent={tone === 'late'} />
                  <Unit v={ss} l="detik" cls={T_.line} urgent={tone === 'late'} />
                </div>

                {/* Bar dari sekarang sampai tenggat */}
                <div className="space-y-1.5">
                  <div className="relative h-2.5 rounded-full bg-ink/10">
                    <div className={`relative h-full overflow-hidden rounded-full transition-[width] duration-1000 ease-linear ${T_.bar}`} style={{ width: `${pct}%` }}>
                      <span className="hx-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                    </div>
                    {/* penanda posisi sekarang */}
                    <span
                      aria-hidden
                      className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-md transition-[left] duration-1000 ease-linear ${T_.bar}`}
                      style={{ left: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink/50">
                    <span>{target.start ? `Mulai ${short(target.start)}` : 'Sekarang'}</span>
                    <span className={`font-mono ${T_.text}`}>{Math.round(pct)}% waktu terpakai</span>
                    <span>Tenggat {short(target.due)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chip: pilih tenggat lain */}
        {ready && (upcoming.length > 1 || overdue > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {overdue > 0 && (
              <span className="hx-fade flex items-center gap-1.5 rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500">
                <FiAlertTriangle size={13} className="hx-blink" />{overdue} terlambat
              </span>
            )}
            {upcoming.slice(0, 5).map((t, i) => {
              const on = target?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPick(t.id)}
                  aria-pressed={on}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className={`hx-fade flex max-w-[14rem] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all duration-300 hover:-translate-y-0.5 active:scale-95 ${
                    on ? 'bg-moss text-white shadow-md shadow-moss/30' : 'bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink'
                  }`}
                >
                  <span className="truncate">{t.title}</span>
                  <span className={`shrink-0 font-mono ${on ? 'text-white/80' : 'text-ink/40'}`}>{rel(t)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}