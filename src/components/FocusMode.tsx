'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FiPause, FiPlay, FiSkipForward, FiX, FiCheck } from 'react-icons/fi';
import { playSound } from '@/lib/sound';
import { confetti } from '@/lib/confetti';
import type { T } from './t';

// Mode Fokus (Pomodoro): layar penuh minimalis untuk satu tugas. Sesi fokus memakai timer tugas di server,
// jadi waktunya otomatis tercatat di Laporan. Istirahat tidak dihitung.
const PRESETS = [{ k: '25', f: 25, b: 5, l: '25 / 5' }, { k: '50', f: 50, b: 10, l: '50 / 10' }, { k: '15', f: 15, b: 3, l: '15 / 3' }] as const;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

type Props = { task: T; onClose: () => void; timer: (id: string, a: 'start' | 'stop') => Promise<void> | void; onDone: (id: string) => void };
export default function FocusMode({ task, onClose, timer, onDone }: Props) {
  const [pre, setPre] = useState<(typeof PRESETS)[number]>(PRESETS[0]);
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [left, setLeft] = useState(PRESETS[0].f * 60);
  const [run, setRun] = useState(false);
  const [rounds, setRounds] = useState(0);
  const end = useRef(0); // waktu akhir (ms) saat berjalan, supaya akurat walau tab di latar belakang
  const logging = useRef(false); // timer server sedang berjalan oleh mode fokus ini
  const closeBtn = useRef<HTMLButtonElement>(null);

  const startServer = useCallback(async () => { if (!logging.current && !task.timerStart) { logging.current = true; await timer(task.id, 'start'); } }, [task.id, task.timerStart, timer]);
  const stopServer = useCallback(async () => { if (logging.current) { logging.current = false; await timer(task.id, 'stop'); } }, [task.id, timer]);

  const begin = useCallback((ph: 'focus' | 'break', secs: number) => {
    setPhase(ph); setLeft(secs); end.current = Date.now() + secs * 1000; setRun(true);
    if (ph === 'focus') startServer();
  }, [startServer]);

  const finish = useCallback(async () => {
    setRun(false); playSound('deadline', true);
    if (phase === 'focus') { await stopServer(); setRounds((r) => r + 1); setPhase('break'); setLeft(pre.b * 60); }
    else { setPhase('focus'); setLeft(pre.f * 60); }
  }, [phase, pre, stopServer]);

  useEffect(() => {
    if (!run) return;
    const i = setInterval(() => { const l = Math.max(0, Math.round((end.current - Date.now()) / 1000)); setLeft(l); if (l <= 0) finish(); }, 250);
    return () => clearInterval(i);
  }, [run, finish]);

  // Judul tab menampilkan sisa waktu
  useEffect(() => {
    const old = document.title; document.title = `${mmss(left)} · ${phase === 'focus' ? 'Fokus' : 'Istirahat'}`;
    return () => { document.title = old; };
  }, [left, phase]);
  // Kunci scroll, Esc menutup, fokus ke tombol tutup
  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; closeBtn.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); toggle(); } };
    document.addEventListener('keydown', h);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', h); };
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // Pastikan timer server berhenti bila komponen dilepas
  useEffect(() => () => { if (logging.current) { logging.current = false; fetch(`/api/tasks/${task.id}/timer`, { method: 'POST', body: JSON.stringify({ action: 'stop' }), keepalive: true }).catch(() => {}); } }, [task.id]);

  const toggle = () => {
    if (run) { setRun(false); if (phase === 'focus') stopServer(); }
    else begin(phase, left);
  };
  const skip = async () => { setRun(false); if (phase === 'focus') await stopServer(); setPhase((p) => (p === 'focus' ? 'break' : 'focus')); setLeft(phase === 'focus' ? pre.b * 60 : pre.f * 60); };
  const close = async () => { setRun(false); await stopServer(); onClose(); };
  const complete = async () => { setRun(false); await stopServer(); confetti(90); onDone(task.id); onClose(); };
  const pick = (p: (typeof PRESETS)[number]) => { setPre(p); if (!run) { setPhase('focus'); setLeft(p.f * 60); } };

  const total = (phase === 'focus' ? pre.f : pre.b) * 60; const pct = Math.min(100, Math.max(0, ((total - left) / total) * 100));
  const R = 118; const C = 2 * Math.PI * R;
  return (
    <div role="dialog" aria-modal="true" aria-label="Mode fokus" className={`a-fade fixed inset-0 z-[100] grid place-items-center overflow-y-auto p-6 text-center backdrop-blur-md transition-colors duration-700 ${phase === 'focus' ? 'bg-paper/95' : 'bg-moss/20'}`}>
      <button ref={closeBtn} onClick={close} aria-label="Keluar dari mode fokus" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-xl text-ink/60 transition hover:bg-ink/10 hover:text-ink active:scale-90"><FiX size={20} /></button>
      <div className="w-full max-w-md space-y-7 py-8">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-widest text-ink/50">{phase === 'focus' ? 'Fokus pada' : 'Istirahat sejenak'}</p>
          <h2 className="font-display text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{task.title}</h2>
        </div>
        <div className="relative mx-auto h-72 w-72">
          <svg viewBox="0 0 260 260" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="130" cy="130" r={R} fill="none" strokeWidth="10" className="stroke-ink/10" />
            <circle cx="130" cy="130" r={R} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} className={`transition-[stroke-dashoffset] duration-300 ease-linear ${phase === 'focus' ? 'stroke-moss' : 'stroke-accent'}`} />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div>
              <p className="font-mono text-6xl font-semibold tabular-nums tracking-tight" aria-live="off">{mmss(left)}</p>
              <p className="mt-1 text-xs text-ink/50">Sesi selesai: {rounds}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button onClick={skip} aria-label={phase === 'focus' ? 'Lewati ke istirahat' : 'Lewati istirahat'} title="Lewati" className="grid h-12 w-12 place-items-center rounded-full text-ink/60 ring-1 ring-ink/15 transition hover:bg-ink/5 active:scale-90"><FiSkipForward size={18} /></button>
          <button onClick={toggle} aria-label={run ? 'Jeda' : 'Mulai'} className={`grid h-16 w-16 place-items-center rounded-full text-white shadow-lg transition hover:brightness-110 active:scale-90 ${phase === 'focus' ? 'bg-moss shadow-moss/30' : 'bg-accent shadow-accent/30'}`}>
            {run ? <FiPause size={26} /> : <FiPlay size={26} className="translate-x-0.5" />}
          </button>
          <button onClick={complete} aria-label="Tandai tugas selesai" title="Tandai selesai" className="grid h-12 w-12 place-items-center rounded-full text-moss ring-1 ring-moss/40 transition hover:bg-moss/10 active:scale-90"><FiCheck size={20} /></button>
        </div>
        <div className="flex items-center justify-center gap-1.5" role="radiogroup" aria-label="Durasi fokus / istirahat (menit)">
          {PRESETS.map((p) => (
            <button key={p.k} role="radio" aria-checked={pre.k === p.k} onClick={() => pick(p)} className={`rounded-full px-3.5 py-1.5 text-xs transition active:scale-95 ${pre.k === p.k ? 'bg-moss text-white' : 'bg-ink/5 text-ink/70 hover:bg-ink/10'}`}>{p.l}</button>
          ))}
        </div>
        <p className="text-xs text-ink/45">Spasi untuk mulai/jeda · Esc untuk keluar. Waktu fokus tercatat otomatis di Laporan.</p>
      </div>
    </div>
  );
}
