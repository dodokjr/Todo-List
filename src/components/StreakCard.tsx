'use client';
import { useEffect, useState } from 'react';
import { FiZap } from 'react-icons/fi';
import type { Badge } from '@/lib/streak';
import ReviveQuiz from './ReviveQuiz';

type S = { current: number; best: number; week: number; today: number; total: number; last14: { day: string; n: number; revived?: boolean }[]; badges: Badge[]; revive?: { streak: number; tries: number } | null };

const HARI = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];
const dayInfo = (day: string) => {
  const d = new Date(day);
  return Number.isNaN(d.getTime()) ? { letter: '', label: day } : { letter: HARI[d.getDay()], label: d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }) };
};

// Streak harian, 14 hari terakhir, dan lencana. Dihitung dari log penyelesaian tugas di semua folder.
export default function StreakCard({ compact = false }: { compact?: boolean }) {
  const [s, setS] = useState<S | null>(null);
  const [quiz, setQuiz] = useState(0); // streak yang sedang dihidupkan (0 = kuis tertutup)
  useEffect(() => {
    let off = false;
    fetch('/api/stats').then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off && d) setS(d); }).catch(() => {});
    return () => { off = true; };
  }, []);

  if (!s) return <div className="h-full min-h-40 animate-pulse rounded-2xl border border-ink/10 bg-ink/5" aria-hidden />;

  const max = Math.max(1, ...s.last14.map((d) => d.n));
  const on = s.badges.filter((b) => b.on);
  const alive = s.current > 0;
  const status = alive ? (s.today > 0 ? 'Streak aman hari ini' : 'Selesaikan 1 tugas untuk lanjut') : 'Mulai streak-mu hari ini';
  const stats: [string, number, string][] = [['Terbaik', s.best, 'hari'], ['7 hari', s.week, 'tugas'], ['Total', s.total, 'tugas']];

  return (
    <section className="relative isolate flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-card p-4 sm:p-5" aria-label="Streak dan pencapaian">
      {alive && <div aria-hidden className="pointer-events-none absolute -left-10 -top-10 -z-10 h-40 w-40 rounded-full bg-accent/15 blur-3xl" />}

      <div className="flex items-center gap-3 sm:gap-4">
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl ring-1 ring-ink/10 ${alive ? 'bg-accent/15' : 'bg-ink/5 grayscale'}`} aria-hidden>🔥</span>
        <div className="min-w-0">
          <p className="font-display text-4xl font-semibold leading-none tabular-nums sm:text-5xl">
            {s.current}<span className="ml-1.5 text-base font-normal text-ink/50">hari</span>
          </p>
          <p className="mt-1.5 text-sm text-ink/60 [text-wrap:balance]">{status}</p>
        </div>
      </div>

      {s.revive && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent/10 px-3 py-2.5">
          <p className="text-sm">Streak {s.revive.streak} hari putus.</p>
          <button onClick={() => setQuiz(s.revive!.streak)} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:brightness-110">Hidupkan lewat kuis</button>
        </div>
      )}
      {quiz > 0 && <ReviveQuiz streak={quiz} onRevived={setS} onClose={() => { setQuiz(0); fetch('/api/stats').then((r) => (r.ok ? r.json() : null)).then((d) => d && setS(d)).catch(() => {}); }} />}

      <dl className="mt-4 grid grid-cols-3 gap-2">
        {stats.map(([k, v, u]) => (
          <div key={k} className="min-w-0 rounded-xl bg-ink/[0.04] px-3 py-2.5">
            <dt className="truncate text-[11px] text-ink/55">{k}</dt>
            <dd className="mt-0.5 truncate font-semibold tabular-nums">{v}<span className="ml-1 text-xs font-normal text-ink/50">{u}</span></dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-ink/55">
          <span>14 hari terakhir</span>
          <span className="tabular-nums">{s.last14.reduce((a, d) => a + d.n, 0)} tugas</span>
        </div>
        <div className="mt-2 flex h-16 items-end gap-1 sm:h-20 sm:gap-1.5" role="img" aria-label="Tugas selesai 14 hari terakhir">
          {s.last14.map((d, i) => {
            const { letter, label } = dayInfo(d.day);
            const last = i === s.last14.length - 1;
            return (
              <div key={d.day} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={d.revived ? `${label}: dihidupkan lewat kuis` : `${label}: ${d.n} tugas`}>
                <span
                  style={{ height: `${d.n ? Math.max(14, (d.n / max) * 100) : 8}%` }}
                  className={`w-full rounded-md transition-all duration-300 ${d.n ? 'bg-moss group-hover:brightness-110' : d.revived ? 'bg-accent/60' : 'bg-ink/10'} ${last ? 'ring-2 ring-moss/30 ring-offset-1 ring-offset-card' : ''}`}
                />
                {letter && <span className={`hidden text-[10px] leading-none sm:block ${last ? 'font-medium text-moss' : 'text-ink/40'}`}>{letter}</span>}
              </div>
            );
          })}
        </div>
      </div>

      {!compact && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-ink/10 pt-3">
          {s.badges.map((b) => (
            <span key={b.id} title={b.desc} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs transition ${b.on ? 'bg-moss/10 font-medium text-moss ring-1 ring-moss/20' : 'bg-ink/5 text-ink/40 grayscale'}`}>
              <span aria-hidden>{b.emoji}</span>{b.label}
            </span>
          ))}
          {on.length === 0 && <span className="flex items-center gap-1.5 text-xs text-ink/50"><FiZap size={12} aria-hidden />Selesaikan tugas pertamamu untuk membuka lencana.</span>}
        </div>
      )}
    </section>
  );
}