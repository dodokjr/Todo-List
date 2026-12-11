'use client';
import UserBadge from '@/components/UserBadge';
import { FiAlertCircle, FiClock, FiUsers } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import type { M } from './Members';
import type { T } from './t';
import { addDays } from '@/lib/taskx';
import { COLS } from './t';

const hm = (s: number) => `${Math.floor(s / 3600)}j ${Math.floor((s % 3600) / 60)}m`;
// Beban kerja per anggota: tugas aktif, terlambat, jatuh tempo 7 hari ke depan, dan waktu tercatat 7 hari terakhir
export default function Workload({ tasks, ms, events, today, me, onPick }: { tasks: T[]; ms: M[]; events: Ev[]; today: string; me: string; onPick?: (userId: string) => void }) {
  const active = tasks.filter((t) => t.status !== 'done');
  const from = addDays(today, -6); const week = addDays(today, 7);
  const rows = [...ms.map((m) => ({ id: m.userId, name: m.name })), { id: '', name: 'Belum ditugaskan' }].map((m) => {
    const mine = active.filter((t) => (t.assignee || '') === m.id);
    const late = mine.filter((t) => t.due && t.due < today).length;
    const soon = mine.filter((t) => t.due && t.due >= today && t.due < week).length;
    const high = mine.filter((t) => t.priority === 'high').length;
    const done = tasks.filter((t) => t.status === 'done' && (t.assignee || '') === m.id).length;
    const secs = events.filter((e) => e.type === 'time' && e.userId === m.id && e.createdAt.slice(0, 10) >= from).reduce((a, e) => a + (Number(e.data) || 0), 0);
    return { ...m, n: mine.length, late, soon, high, done, secs };
  }).filter((r) => r.id !== '' || r.n > 0);
  const max = Math.max(1, ...rows.map((r) => r.n)); const avg = rows.filter((r) => r.id).length ? active.filter((t) => t.assignee).length / rows.filter((r) => r.id).length : 0;
  return (
    <section className="space-y-4" aria-label="Beban kerja anggota">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 font-medium"><FiUsers className="text-moss" />Team Workload</h3>
        <p className="text-xs text-ink/50">Rata-rata {avg.toFixed(1)} tugas aktif per anggota · waktu = 7 hari terakhir</p>
      </div>
      {tasks.length > 0 && (
        <div className="space-y-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10">
          <p className="text-xs font-medium uppercase tracking-wide text-ink/50">Distribusi pekerjaan</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-ink/10" role="img" aria-label="Komposisi status tugas">
            {COLS.map(([k], i) => { const n = tasks.filter((t) => t.status === k).length; return n ? <div key={k} className={`${['bg-ink/30', 'bg-accent', 'bg-moss'][i] || 'bg-ink/30'} transition-[width] duration-700`} style={{ width: `${(n / tasks.length) * 100}%` }} title={`${COLS[i][1]}: ${n}`} /> : null; })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/60">
            {COLS.map(([k, l], i) => <span key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${['bg-ink/30', 'bg-accent', 'bg-moss'][i] || 'bg-ink/30'}`} />{l} {tasks.filter((t) => t.status === k).length}</span>)}
            <span className="ml-auto">Aktif: tinggi {active.filter((t) => t.priority === 'high').length} · sedang {active.filter((t) => t.priority === 'med').length} · rendah {active.filter((t) => t.priority === 'low').length}</span>
          </div>
        </div>
      )}
      {rows.length === 0 && <p className="rounded-xl border border-dashed border-ink/10 px-3 py-10 text-center text-sm text-ink/45">Belum ada tugas aktif.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((r, i) => {
          const heavy = r.id && avg > 0 && r.n >= Math.max(3, avg * 1.5);
          return (
            <button key={r.id || 'none'} onClick={() => onPick?.(r.id)} style={{ animationDelay: `${i * 50}ms` }} className="a-rise space-y-2.5 rounded-2xl bg-card p-4 text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]" title="Klik untuk memfilter papan ke tugas ini">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-moss/10 text-xs font-semibold text-moss">{r.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{r.name}<UserBadge uid={r.id} />{r.id === me && <span className="ml-1.5 text-xs font-normal text-ink/40">(kamu)</span>}</span>
                {heavy && <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-500">Padat</span>}
                <span className="font-mono text-xl font-semibold tabular-nums">{r.n}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink/10"><div className={`h-full rounded-full transition-[width] duration-700 ease-out ${heavy ? 'bg-rose-500' : 'bg-moss'}`} style={{ width: `${(r.n / max) * 100}%` }} /></div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/60">
                <span className={r.late ? 'flex items-center gap-1 font-medium text-rose-500' : ''}>{r.late > 0 && <FiAlertCircle size={12} />}{r.late} terlambat</span>
                <span>{r.soon} jatuh tempo ≤7 hari</span>
                <span>{r.high} prioritas tinggi</span>
                <span>{r.done} selesai</span>
                <span className="flex items-center gap-1"><FiClock size={12} />{hm(r.secs)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
