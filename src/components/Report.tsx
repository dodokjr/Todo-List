'use client';
import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiDownload } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import type { T } from './t';

const hm = (s: number) => `${Math.floor(s / 3600)}j ${Math.floor((s % 3600) / 60)}m`;
const OPTS = [[7, '7 hari'], [30, '30 hari'], [0, 'Semua']] as const;

// Angka naik halus dari nilai sebelumnya ke nilai baru
function useCount(to: number) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const a = from.current;
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      const x = a + (to - a) * (1 - Math.pow(1 - p, 3)); // ease-out cubic
      from.current = x;
      setV(x);
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return v;
}

function Bars({ title, rows, replay }: { title: string; rows: [string, number][]; replay: number }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="a-rise space-y-2 rounded-xl bg-card p-4 ring-1 ring-ink/10 transition-shadow hover:shadow-md">
      <h3 className="font-medium">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-ink/50">Belum ada data.</p>}
      {rows.map(([k, v], n) => (
        <div key={`${k}-${replay}`} className="group space-y-0.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="truncate">{k}</span>
            <span className="shrink-0 font-mono text-xs text-ink/70">{hm(v)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded bg-ink/5">
            <div
              className="a-grow h-2 rounded bg-moss transition-[filter] group-hover:brightness-125"
              style={{ width: `${(v / max) * 100}%`, animationDelay: `${Math.min(n, 10) * 60}ms` }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}

// Laporan waktu dari entri timer (dicatat tiap timer dihentikan)
export default function Report({ events, tasks, nameOf }: { events: Ev[]; tasks: T[]; nameOf: (u: string) => string }) {
  const [days, setDays] = useState(7);
  const [saved, setSaved] = useState(false);
  const cut = days ? new Date(Date.now() - days * 86400000).toISOString() : '';
  const f = events.filter((e) => e.type === 'time' && e.createdAt >= cut);
  const title = (id: string) => tasks.find((t) => t.id === id)?.title || '(tugas dihapus)';
  const sum = (key: (e: Ev) => string) => { const m = new Map<string, number>(); f.forEach((e) => m.set(key(e), (m.get(key(e)) || 0) + Number(e.data || 0))); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const total = f.reduce((a, e) => a + Number(e.data || 0), 0);
  const shown = useCount(total);
  const idx = OPTS.findIndex((o) => o[0] === days);

  const csv = () => {
    const rows = [['Tanggal', 'Anggota', 'Tugas', 'Durasi (detik)', 'Durasi (jam)'], ...f.map((e) => [e.createdAt.slice(0, 10), nameOf(e.userId), title(e.taskId), e.data, (Number(e.data) / 3600).toFixed(2)])];
    const body = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' })); a.download = `laporan-waktu-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Segmen dengan pil yang bergeser */}
        <div className="relative grid grid-cols-3 rounded-lg bg-ink/5 p-1 text-sm">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md bg-moss shadow-sm transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${idx * 100}%)` }}
          />
          {OPTS.map(([d, l]) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`relative z-10 px-4 py-1.5 transition-colors active:scale-95 ${days === d ? 'text-white' : 'text-ink/70 hover:text-ink'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="text-sm">Total: <b className="font-mono tabular-nums">{hm(Math.round(shown))}</b></p>
        <button onClick={csv} disabled={!f.length} className="btn ml-auto flex items-center gap-1 transition active:scale-95">
          {saved ? <FiCheck key="ok" className="a-pop text-moss" /> : <FiDownload />}
          {saved ? 'Terunduh' : 'Ekspor CSV'}
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Bars replay={days} title="Per anggota" rows={sum((e) => nameOf(e.userId))} />
        <Bars replay={days} title="Per tugas" rows={sum((e) => title(e.taskId))} />
        <Bars replay={days} title="Per hari" rows={sum((e) => e.createdAt.slice(0, 10)).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14)} />
      </div>
    </div>
  );
}