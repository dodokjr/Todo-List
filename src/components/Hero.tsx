'use client';
import { useEffect, useState } from 'react';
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

function Unit({ v, l, cls }: { v: number; l: string; cls: string }) {
  return (
    <div className={`grid min-w-0 place-items-center rounded-2xl border bg-card/70 px-1 py-3 backdrop-blur transition-colors duration-500 ${cls}`}>
      <span key={v} className="a-tick font-mono text-2xl font-semibold tabular-nums sm:text-3xl">{pad(v)}</span>
      <span className="mt-0.5 text-[10px] uppercase tracking-widest text-ink/50">{l}</span>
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

  return (
    <header className="a-rise relative overflow-hidden rounded-3xl border border-ink/10 bg-gradient-to-br from-moss/15 via-card to-accent/10 p-4 shadow-sm sm:p-6">
      {/* Latar bergerak */}
      <div aria-hidden className="a-float pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-moss/25 blur-3xl" />
      <div aria-hidden className="a-float pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-accent/20 blur-3xl [animation-delay:-4s]" />

      <div className="relative space-y-5">
        {/* Baris atas: identitas + aksi */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-moss/15 text-moss ring-1 ring-moss/20">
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
          <div className="a-rise rounded-2xl border border-ink/10 bg-card/70 p-4 backdrop-blur sm:p-5" style={{ animationDelay: '80ms' }}>
            <p className="flex items-center gap-1.5 text-xs text-ink/50">
              <FiClock size={13} />{ready ? greet(d.getHours()) : 'Memuat waktu...'}
            </p>
            <p className="mt-2 flex items-baseline font-mono text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl" aria-live="off">
              {ready ? (
                <>
                  <span>{pad(d.getHours())}</span>
                  <span className="mx-0.5 animate-pulse text-moss">:</span>
                  <span>{pad(d.getMinutes())}</span>
                  <span className="mx-0.5 animate-pulse text-moss">:</span>
                  <span key={d.getSeconds()} className="a-tick inline-block text-ink/60">{pad(d.getSeconds())}</span>
                </>
              ) : (
                <span className="text-ink/20">--:--:--</span>
              )}
            </p>
            <p className="mt-2 text-sm text-ink/70">
              {ready ? `${HARI[d.getDay()]}, ${d.getDate()} ${NAMA[d.getMonth()]} ${d.getFullYear()}` : '\u00A0'}
            </p>
          </div>

          {/* Hitung mundur ke tenggat */}
          <div className="a-rise rounded-2xl border border-ink/10 bg-card/70 p-4 backdrop-blur sm:p-5" style={{ animationDelay: '160ms' }}>
            {!ready ? (
              <div className="h-32 animate-pulse rounded-xl bg-ink/5" />
            ) : !target ? (
              <div className="grid h-full min-h-32 place-items-center gap-1 text-center">
                <span className="a-pop grid h-11 w-11 place-items-center rounded-2xl bg-moss/10 text-moss"><FiFlag size={20} /></span>
                <p className="font-medium">Tidak ada tenggat yang berjalan</p>
                <p className="text-sm text-ink/60">
                  {overdue ? `${overdue} tugas sudah lewat tenggat.` : 'Tambahkan tugas dengan tenggat untuk memulai hitung mundur.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div key={target.id} className="a-fade min-w-0">
                    <p className="text-xs text-ink/50">Menuju tenggat</p>
                    <p className="truncate font-medium" title={target.title}>{target.title}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-500 ${T_.soft} ${T_.text}`}>
                    {T_.label}
                  </span>
                </div>

                <div className={`grid grid-cols-4 gap-2 ${T_.text}`}>
                  <Unit v={dd} l="hari" cls={T_.line} />
                  <Unit v={hh} l="jam" cls={T_.line} />
                  <Unit v={mm} l="menit" cls={T_.line} />
                  <Unit v={ss} l="detik" cls={T_.line} />
                </div>

                {/* Bar dari sekarang sampai tenggat */}
                <div className="space-y-1.5">
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-ink/10">
                    <div className={`relative h-full overflow-hidden rounded-full transition-[width] duration-1000 ease-linear ${T_.bar}`} style={{ width: `${pct}%` }}>
                      <span className="a-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                    </div>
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
          <div className="a-fade flex flex-wrap items-center gap-2">
            {overdue > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500">
                <FiAlertTriangle size={13} />{overdue} terlambat
              </span>
            )}
            {upcoming.slice(0, 5).map((t) => {
              const on = target?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPick(t.id)}
                  aria-pressed={on}
                  className={`flex max-w-[14rem] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all duration-200 active:scale-95 ${
                    on ? 'bg-moss text-white shadow-sm' : 'bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink'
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