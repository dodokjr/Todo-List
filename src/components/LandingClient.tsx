'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FiClock, FiCheck } from 'react-icons/fi';

/* Muncul halus saat masuk layar (kelas .reveal / .is-in didefinisikan di halaman) */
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
const DOTS = ['bg-ink/30', 'bg-amber-500', 'bg-moss'];

// path = posisi kolom kartu pada tiap langkah (siklus 6 langkah)
const TASKS = [
  { name: 'Susun brief proyek', who: 'Sari', bar: 'bg-amber-500', path: [0, 1, 1, 2, 2, 2] },
  { name: 'Riset kompetitor', who: 'Budi', bar: 'bg-emerald-500', path: [0, 0, 1, 1, 2, 2] },
  { name: 'Desain halaman utama', who: 'Dewi', bar: 'bg-rose-500', path: [1, 1, 1, 2, 2, 0] },
  { name: 'Review kode', who: 'Andi', bar: 'bg-sky-500', path: [0, 0, 0, 1, 1, 1] },
];
const STEPS = 6;
const CARD_H = 64;
const HEAD_H = 40;

const LOCAL_CSS = `
@keyframes lb-pop{0%{transform:scale(.94);box-shadow:0 0 0 0 rgb(var(--moss,60 110 80)/.55)}60%{transform:scale(1.04)}100%{transform:none;box-shadow:0 0 0 10px transparent}}
.lb-pop{animation:lb-pop .8s cubic-bezier(.34,1.4,.64,1)}
@keyframes lb-toast{0%{opacity:0;transform:translateY(10px) scale(.96)}12%,85%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}
.lb-toast{animation:lb-toast 2.4s ease both}
@keyframes lb-cursor{0%{left:14%;top:30%}25%{left:56%;top:68%}50%{left:80%;top:22%}75%{left:34%;top:12%}100%{left:14%;top:30%}}
.lb-cursor{animation:lb-cursor 12s ease-in-out infinite}
@keyframes lb-bob{50%{transform:translateY(-6px) rotate(-3deg)}}
.lb-bob{animation:lb-bob 4s ease-in-out infinite}
@keyframes lb-sweep{to{transform:translateX(100%)}}
.lb-sweep::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgb(255 255 255/.45),transparent);animation:lb-sweep 2.4s linear infinite}
@media (prefers-reduced-motion:reduce){.lb-pop,.lb-toast,.lb-cursor,.lb-bob,.lb-sweep::after{animation:none!important}.lb-toast{opacity:1}}
`;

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
  const doneN = cols.filter((c) => c === 2).length;

  // kartu yang baru pindah pada langkah ini -> teks notifikasi
  const moved = TASKS.findIndex((t) => t.path[tick] !== t.path[(tick + STEPS - 1) % STEPS]);

  return (
    <div className="relative">
      <style dangerouslySetInnerHTML={{ __html: LOCAL_CSS }} />

      <div className="relative overflow-hidden rounded-3xl border border-ink/10 bg-card/85 p-3 shadow-[0_30px_70px_-28px_rgb(0_0_0/.45)] ring-1 ring-white/10 backdrop-blur-xl sm:p-4">
        {/* Bilah jendela */}
        <div className="mb-3 flex items-center gap-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-moss/80" />
          </span>
          <span className="ml-2 truncate font-display text-sm font-semibold">Tim Produk</span>
          <span className="ml-1 flex items-center gap-1.5 rounded-full bg-moss/10 px-2.5 py-0.5 font-mono text-[11px] text-moss">
            <FiClock size={11} />
            {timer}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-moss">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-moss" />
            Live
          </span>
        </div>

        {/* Progres keseluruhan */}
        <div className="mb-3 flex items-center gap-3">
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
            <div
              className="lb-sweep relative h-full overflow-hidden rounded-full bg-gradient-to-r from-moss to-accent transition-[width] duration-700 ease-[cubic-bezier(.5,0,.2,1)]"
              style={{ width: `${(doneN / TASKS.length) * 100}%` }}
            />
          </div>
          <span className="font-mono text-[11px] tabular-nums text-ink/55">
            {doneN}/{TASKS.length}
          </span>
        </div>

        <div className="relative" style={{ height: HEAD_H + CARD_H * 4 + 16 }}>
          <div className="absolute inset-0 grid grid-cols-3 gap-2">
            {COLS.map((c, k) => (
              <div key={c} className="rounded-2xl bg-ink/[0.045] px-2.5 pt-2.5">
                <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-ink/60">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOTS[k]}`} />
                  <span className="truncate">{c}</span>
                  <span className="ml-auto rounded-full bg-ink/10 px-1.5 font-mono text-[10px] tabular-nums">{cols.filter((x) => x === k).length}</span>
                </p>
              </div>
            ))}
          </div>

          {TASKS.map((t, i) => {
            const done = cols[i] === 2;
            return (
              <div
                key={t.name}
                className="absolute rounded-xl bg-paper p-2 shadow-sm ring-1 ring-ink/10 transition-[left,top] duration-700 ease-[cubic-bezier(.5,0,.2,1)]"
                style={{
                  width: 'calc(33.333% - 12px)',
                  height: CARD_H - 8,
                  left: `calc(${cols[i]} * 33.333% + 6px)`,
                  top: HEAD_H + order[i] * CARD_H,
                }}
              >
                {/* key = kolom, sehingga animasi "pop" diputar ulang tiap kartu pindah */}
                <div key={cols[i]} className={`h-full rounded-lg ${i === moved ? 'lb-pop' : ''}`}>
                  <p className={`text-[11px] font-medium leading-tight transition-opacity sm:text-xs ${done ? 'line-through opacity-45' : ''}`}>{t.name}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className={`h-1.5 w-6 rounded-full ${t.bar}`} />
                    {done ? (
                      <FiCheck className="ml-auto text-moss" size={13} strokeWidth={3} />
                    ) : (
                      <span className="ml-auto grid h-5 w-5 place-items-center rounded-full bg-moss/15 text-[9px] font-bold text-moss">{t.who[0]}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Kursor rekan tim */}
          <div className="pointer-events-none absolute inset-0 hidden sm:block">
            <div className="lb-cursor absolute">
              <svg width="16" height="16" viewBox="0 0 16 16" className="text-moss drop-shadow">
                <path d="M2 1l11 5-5 1.5L6 13z" fill="currentColor" />
              </svg>
              <span className="ml-3 -mt-1 inline-block rounded-md bg-moss px-1.5 py-0.5 text-[10px] font-medium text-white">Dewi</span>
            </div>
          </div>
        </div>

        {/* Notifikasi aktivitas */}
        <div className="mt-1 h-8" aria-live="off">
          {moved >= 0 && (
            <p key={tick} className="lb-toast mx-auto flex w-fit max-w-full items-center gap-2 truncate rounded-full border border-ink/10 bg-paper/90 px-3 py-1.5 text-[11px] shadow-sm">
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-moss/15 text-[8px] font-bold text-moss">{TASKS[moved].who[0]}</span>
              <span className="truncate">
                {TASKS[moved].who} memindahkan <b className="font-medium">{TASKS[moved].name}</b> ke {COLS[cols[moved]]}
              </span>
            </p>
          )}
        </div>
      </div>

      <div className="lb-bob absolute -bottom-4 -left-4 hidden rotate-[-3deg] rounded-xl border border-ink/10 bg-accent px-3 py-1.5 font-display text-sm font-semibold text-ink shadow-lg sm:block">
        tanpa refresh ✦
      </div>
    </div>
  );
}