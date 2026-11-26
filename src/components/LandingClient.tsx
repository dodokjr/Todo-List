'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FiClock } from 'react-icons/fi';

/* Muncul halus saat masuk layar */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${on ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/* Timer yang benar-benar berjalan */
function useTimer(start: number) {
  const [s, setS] = useState(start);
  useEffect(() => {
    const id = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

const COLS = ['Akan dikerjakan', 'Sedang berjalan', 'Selesai'];

// path = posisi kolom kartu pada tiap langkah (siklus 6 langkah)
const TASKS = [
  { name: 'Susun brief proyek', who: 'Sari', bar: 'bg-amber-500', path: [0, 1, 1, 2, 2, 2] },
  { name: 'Riset kompetitor', who: 'Budi', bar: 'bg-emerald-500', path: [0, 0, 1, 1, 2, 2] },
  { name: 'Desain halaman utama', who: 'Dewi', bar: 'bg-rose-500', path: [1, 1, 1, 2, 2, 0] },
  { name: 'Review kode', who: 'Andi', bar: 'bg-amber-500', path: [0, 0, 0, 1, 1, 1] },
];
const STEPS = 6;
const CARD_H = 60;
const HEAD_H = 36;

/* Papan mini: kartu berpindah kolom sendiri */
export function LiveBoard() {
  const [tick, setTick] = useState(0);
  const timer = useTimer(42 * 60 + 10);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => (t + 1) % STEPS), 2400);
    return () => clearInterval(id);
  }, []);

  const cols = TASKS.map((t) => t.path[tick]);
  const order = TASKS.map((_, i) => cols.slice(0, i).filter((c) => c === cols[i]).length);

  return (
    <div className="relative">
      <div className="rounded-2xl border-2 border-ink bg-card p-3 shadow-[8px_8px_0_0_rgb(var(--ink,20_20_20)/1)] sm:p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="truncate font-display text-sm font-semibold">Tim Produk</span>
          <span className="ml-2 flex items-center gap-1.5 rounded-full bg-moss/10 px-2.5 py-0.5 font-mono text-[11px] text-moss">
            <FiClock size={11} />
            {timer}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-moss">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-moss" />
            Live
          </span>
        </div>

        <div className="relative" style={{ height: HEAD_H + CARD_H * 4 + 20 }}>
          <div className="absolute inset-0 grid grid-cols-3 gap-2">
            {COLS.map((c) => (
              <div key={c} className="rounded-xl bg-ink/[0.05] px-2 pt-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-ink/55 sm:text-[11px]">{c}</p>
              </div>
            ))}
          </div>

          {TASKS.map((t, i) => {
            const done = cols[i] === 2;
            return (
              <div
                key={t.name}
                className="absolute rounded-lg bg-paper p-2 ring-1 ring-ink/15 transition-[left,top] duration-700 ease-[cubic-bezier(.5,0,.2,1)]"
                style={{
                  width: 'calc(33.333% - 12px)',
                  height: CARD_H - 8,
                  left: `calc(${cols[i]} * 33.333% + 6px)`,
                  top: HEAD_H + order[i] * CARD_H,
                }}
              >
                <p className={`text-[11px] font-medium leading-tight transition-opacity sm:text-xs ${done ? 'line-through opacity-45' : ''}`}>{t.name}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className={`h-1.5 w-6 rounded-full ${t.bar}`} />
                  <span className="ml-auto grid h-5 w-5 place-items-center rounded-full bg-moss/15 text-[9px] font-bold text-moss">{t.who[0]}</span>
                </div>
              </div>
            );
          })}

          {/* Kursor rekan tim */}
          <div className="cursor-fly pointer-events-none absolute left-0 top-0 hidden sm:block">
            <svg width="16" height="16" viewBox="0 0 16 16" className="text-moss drop-shadow">
              <path d="M2 1l11 5-5 1.5L6 13z" fill="currentColor" />
            </svg>
            <span className="ml-3 -mt-1 inline-block rounded-md bg-moss px-1.5 py-0.5 text-[10px] font-medium text-white">Dewi</span>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-4 -left-4 hidden rotate-[-3deg] rounded-lg bg-accent px-3 py-1.5 font-display text-sm font-semibold text-ink shadow-md sm:block bob">
        tanpa refresh ✦
      </div>
    </div>
  );
}