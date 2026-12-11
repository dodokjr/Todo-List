'use client';
import UserBadge from '@/components/UserBadge';
import { useEffect, useState } from 'react';
import { FiAlertTriangle, FiClock, FiFlag, FiUser, FiUsers } from 'react-icons/fi';
import type { T } from './t';

const D = 86400000;
const LIMIT = 10; // jumlah chip tenggat sebelum sisanya diringkas jadi "+N lagi"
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
    <div className={`grid min-w-0 place-items-center rounded-2xl border bg-card/80 px-1 py-2.5 transition-colors duration-500 sm:py-3 ${cls}`}>
      <span key={v} className="a-tick font-mono text-xl font-semibold tabular-nums sm:text-3xl">{pad(v)}</span>
      <span className="mt-0.5 text-[9px] uppercase tracking-widest text-ink/50 sm:text-[10px]">{l}</span>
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
  const [all, setAll] = useState(false); // tampilkan semua chip tenggat

  // Jam berdetak tiap detik; berhenti saat tab tidak terlihat dan langsung menyusul saat kembali
  useEffect(() => {
    setNow(Date.now());
    const tick = () => { if (!document.hidden) setNow(Date.now()); };
    const i = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); };
  }, []);

  const ready = now !== null;
  const n = now ?? 0;
  const d = new Date(n);

  const open = tasks.filter((t) => t.status !== doneKey && t.due);
  const upcoming = open.filter((t) => endOf(t.due) >= n).sort((a, b) => a.due.localeCompare(b.due));
  const overdue = open.filter((t) => endOf(t.due) < n).length;
  const target = upcoming.find((t) => t.id === pick) ?? upcoming[0];
  const shown = all ? upcoming : upcoming.slice(0, LIMIT);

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
    <header className="a-rise relative isolate overflow-hidden rounded-3xl border border-ink/10 bg-gradient-to-br from-moss/15 via-card to-accent/10 p-4 shadow-sm sm:p-6">
      {/* Latar statis (tanpa blur / animasi) supaya ringan */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(50% 80% at 100% 0%, rgb(var(--moss,60 110 80)/.18), transparent 65%), radial-gradient(45% 70% at 0% 100%, rgb(var(--accent,245 158 11)/.14), transparent 65%)',
        }}
      />

      <div className="relative space-y-4 sm:space-y-5">
        {/* Baris atas: identitas + aksi (di HP aksi turun ke baris sendiri) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-moss/15 text-moss ring-1 ring-moss/20">
              {team ? <FiUsers size={20} /> : <FiUser size={20} />}
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold tracking-tight sm:text-2xl md:text-3xl">{name}<UserBadge uid="me" /></h1>
              <p className="flex items-center gap-1.5 text-xs text-ink/50" title={live ? 'Terhubung real-time' : 'Menyambung ulang...'}>
                <span className="relative flex h-1.5 w-1.5">
                  {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss opacity-60" />}
                  <span className={`relative inline-flex h-1.5 w-1.5 rounded-full transition-colors ${live ? 'bg-moss' : 'bg-ink/30'}`} />
                </span>
                {live ? 'Tersinkron langsung' : 'Menyambung ulang...'}
              </p>
            </div>
          </div>
          {actions && <div className="flex w-full flex-wrap items-center gap-1.5 sm:ml-auto sm:w-auto sm:justify-end">{actions}</div>}
        </div>

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* Jam & tanggal sekarang */}
          <div className="a-rise rounded-2xl border border-ink/10 bg-card/80 p-4 sm:p-5" style={{ animationDelay: '80ms' }}>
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

          {/* Hitung mundur ke tenggat (garis tepi mengikuti tingkat urgensi) */}
          <div
            className={`a-rise rounded-2xl border bg-card/80 p-4 transition-colors duration-500 sm:p-5 ${ready && target ? T_.line : 'border-ink/10'}`}
            style={{ animationDelay: '160ms' }}
          >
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
                    <p className="text-xs text-ink/50">Menuju tenggat · {short(target.due)}</p>
                    <p className="truncate font-medium" title={target.title}>{target.title}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-500 ${T_.soft} ${T_.text}`}>
                    {T_.label}
                  </span>
                </div>

                <div className={`grid grid-cols-4 gap-1.5 sm:gap-2 ${T_.text}`}>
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
                  <div className="flex items-center justify-between gap-2 text-[11px] text-ink/50">
                    <span className="truncate">{target.start ? `Mulai ${short(target.start)}` : 'Sekarang'}</span>
                    <span className={`shrink-0 font-mono ${T_.text}`}>{Math.round(pct)}% waktu terpakai</span>
                    <span className="hidden truncate sm:inline">Tenggat {short(target.due)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chip: pilih tenggat lain. HP: satu baris yang bisa digeser. Layar lebar: membungkus. Lebih dari 10 diringkas "+N lagi" */}
        {ready && (upcoming.length > 1 || overdue > 0) && (
          <div className="a-fade -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
            {overdue > 0 && (
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500">
                <FiAlertTriangle size={13} />{overdue} terlambat
              </span>
            )}
            {shown.map((t) => {
              const on = target?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPick(t.id)}
                  aria-pressed={on}
                  title={`${t.title} · tenggat ${short(t.due)}`}
                  className={`flex min-h-8 max-w-[12rem] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all duration-200 active:scale-95 sm:max-w-[16rem] ${
                    on ? 'bg-moss text-white shadow-sm' : 'bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink'
                  }`}
                >
                  <span className="truncate">{t.title}</span>
                  <span className={`shrink-0 font-mono ${on ? 'text-white/80' : 'text-ink/40'}`}>{rel(t)}</span>
                  <span className={`hidden shrink-0 sm:inline ${on ? 'text-white/60' : 'text-ink/30'}`}>· {short(t.due)}</span>
                </button>
              );
            })}
            {upcoming.length > LIMIT && (
              <button
                onClick={() => setAll((a) => !a)}
                aria-expanded={all}
                className="min-h-8 shrink-0 rounded-full border border-dashed border-ink/20 px-3 py-1.5 text-xs text-ink/60 transition hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:scale-95"
              >
                {all ? 'Ringkas' : `+${upcoming.length - LIMIT} lagi`}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}