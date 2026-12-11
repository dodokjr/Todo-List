'use client';
import UserBadge from '@/components/UserBadge';
import { useState } from 'react';
import { FiTarget, FiPlus, FiMinus, FiTrash2, FiCheckCircle, FiLink, FiHash, FiX, FiFlag } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import type { T } from './t';
import DateField from './DateField';
import { parseGoals, goalProgress, type GoalState } from '@/lib/planx';
import { planCall } from '@/lib/planapi';
import { toast } from '@/lib/toast';

const field = 'rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-ink/40 hover:border-ink/20 focus:border-moss focus:ring-4 focus:ring-moss/15';
const STATE: Record<GoalState, { l: string; c: string; bar: string }> = {
  done: { l: 'Tercapai', c: 'bg-moss/15 text-moss', bar: 'bg-moss' },
  ontrack: { l: 'Sesuai jalur', c: 'bg-sky-500/10 text-sky-600 dark:text-sky-300', bar: 'bg-sky-500' },
  behind: { l: 'Tertinggal', c: 'bg-amber-500/15 text-amber-600 dark:text-amber-300', bar: 'bg-amber-500' },
  late: { l: 'Lewat tenggat', c: 'bg-rose-500/10 text-rose-500', bar: 'bg-rose-500' },
  open: { l: 'Berjalan', c: 'bg-ink/10 text-ink/60', bar: 'bg-moss' },
};

// GOALS TRACKER — target yang ingin dicapai di folder ini. Progres bisa angka manual atau otomatis dari tugas terpilih.
export default function Goals({ wid, me, isAdmin, evs, tasks, today, nameOf, onChange }: { wid: string; me: string; isAdmin: boolean; evs: Ev[]; tasks: T[]; today: string; nameOf: (u: string) => string; onChange: () => void }) {
  const goals = parseGoals(evs);
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(''); const [mode, setMode] = useState<'num' | 'task'>('num');
  const [target, setTarget] = useState('10'); const [unit, setUnit] = useState(''); const [due, setDue] = useState(''); const [picked, setPicked] = useState<string[]>([]);
  const call = async (b: Record<string, unknown>) => { const ok = await planCall(wid, b); if (ok) onChange(); return ok; };
  const reset = () => { setTitle(''); setTarget('10'); setUnit(''); setDue(''); setPicked([]); setMode('num'); setOpen(false); };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { toast.warning('Isi dulu judul targetnya.'); return; }
    if (mode === 'task' && !picked.length) { toast.warning('Pilih minimal satu tugas untuk dilacak.'); return; }
    setBusy(true);
    const ok = await call({ op: 'goal.add', title, target: mode === 'num' ? Number(target) || 1 : 1, unit: mode === 'num' ? unit : '', due, taskIds: mode === 'task' ? picked : [] });
    setBusy(false); if (ok) { toast.success('Target ditambahkan.'); reset(); }
  };
  const rows = goals.map((g) => ({ g, p: goalProgress(g, tasks, today) }));
  const done = rows.filter((r) => r.p.state === 'done').length; const risk = rows.filter((r) => r.p.state === 'behind' || r.p.state === 'late').length;
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.p.pct, 0) / rows.length) : 0;
  const pickable = tasks.filter((t) => t.status !== 'done' || picked.includes(t.id)).slice(0, 60);

  return (
    <section className="space-y-4" aria-label="Goals Tracker">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="flex items-center gap-2 font-medium"><FiTarget className="text-moss" />Goals Tracker</h3>
        <p className="text-xs text-ink/50">Target yang ingin dicapai di folder ini</p>
        <button onClick={() => setOpen((v) => !v)} className="ml-auto flex items-center gap-1.5 rounded-xl bg-moss px-3.5 py-2 text-sm text-white transition active:scale-95">{open ? <FiX size={15} /> : <FiPlus size={15} />}{open ? 'Tutup' : 'Target baru'}</button>
      </div>

      {rows.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[['Rata-rata progres', `${avg}%`, 'text-moss'], ['Tercapai', `${done}/${rows.length}`, 'text-moss'], ['Perlu perhatian', String(risk), risk ? 'text-rose-500' : 'text-ink/60']].map(([l, v, c]) => (
            <div key={l} className="rounded-2xl bg-card p-3 text-center ring-1 ring-ink/10"><div className={`font-mono text-xl font-semibold tabular-nums ${c}`}>{v}</div><div className="text-[11px] text-ink/50">{l}</div></div>
          ))}
        </div>
      )}

      {open && (
        <form onSubmit={add} className="a-rise space-y-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10">
          <input className={`${field} w-full`} placeholder="Contoh: Rilis versi 1.0, Baca 12 buku, Tabungan Rp5 juta" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <div className="flex w-full rounded-xl bg-ink/5 p-1 text-sm sm:w-auto sm:self-start" role="group" aria-label="Cara mengukur progres">
            {([['num', 'Angka manual', FiHash], ['task', 'Dari tugas', FiLink]] as const).map(([k, l, Ic]) => (
              <button type="button" key={k} onClick={() => setMode(k)} aria-pressed={mode === k} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 transition ${mode === k ? 'bg-moss text-white shadow-sm' : 'text-ink/70 hover:text-ink'}`}><Ic size={14} />{l}</button>
            ))}
          </div>
          {mode === 'num' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={field} inputMode="numeric" placeholder="Jumlah target" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, '').slice(0, 9))} />
              <input className={field} placeholder="Satuan (buku, km, juta…)" value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} />
            </div>
          ) : (
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-ink/10 p-2">
              {pickable.length === 0 && <p className="px-2 py-4 text-center text-xs text-ink/45">Belum ada tugas di folder ini.</p>}
              {pickable.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition hover:bg-ink/5">
                  <input type="checkbox" className="accent-[var(--moss,#4a7c59)]" checked={picked.includes(t.id)} onChange={() => setPicked((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))} />
                  <span className={`min-w-0 flex-1 truncate ${t.status === 'done' ? 'text-ink/40 line-through' : ''}`}>{t.title}</span>
                </label>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-ink/55"><span>Tenggat (opsional)</span><DateField value={due} onChange={setDue} /></div>
            <button disabled={busy} className="ml-auto rounded-xl bg-moss px-4 py-2.5 text-sm text-white transition active:scale-95 disabled:opacity-60">{busy ? 'Menyimpan…' : 'Simpan target'}</button>
          </div>
        </form>
      )}

      {rows.length === 0 && !open && <p className="rounded-xl border border-dashed border-ink/10 px-3 py-10 text-center text-sm text-ink/45">Belum ada target. Tekan “Target baru” untuk mulai melacak sesuatu yang ingin dicapai.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(({ g, p }, i) => {
          const st = STATE[p.state]; const canDel = g.userId === me || isAdmin;
          return (
            <article key={g.id} style={{ animationDelay: `${i * 50}ms` }} className="a-rise space-y-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><h4 className="break-words font-medium leading-snug">{g.title}</h4><p className="text-xs text-ink/45">oleh {nameOf(g.userId)}<UserBadge uid={g.userId} />{g.due && <> · tenggat {g.due}{p.daysLeft !== null && p.state !== 'done' && <> ({p.daysLeft >= 0 ? `${p.daysLeft} hari lagi` : `lewat ${-p.daysLeft} hari`})</>}</>}</p></div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${st.c}`}>{st.l}</span>
                {canDel && <button onClick={() => { if (confirm(`Hapus target “${g.title}”?`)) call({ op: 'goal.del', id: g.id }); }} aria-label="Hapus target" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/35 transition hover:bg-rose-500/10 hover:text-rose-500"><FiTrash2 size={14} /></button>}
              </div>
              <div className="flex items-end justify-between gap-2"><span className="font-mono text-2xl font-semibold tabular-nums">{p.pct}%</span><span className="text-xs text-ink/55">{p.cur}/{p.target} {p.linked ? 'tugas selesai' : g.unit}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full transition-[width] duration-700 ease-out ${st.bar}`} style={{ width: `${p.pct}%` }} /></div>
              {p.linked ? (
                <p className="flex items-center gap-1.5 text-xs text-ink/50"><FiLink size={12} />Progres otomatis dari {g.taskIds.length} tugas terhubung</p>
              ) : (
                <div className="flex items-center gap-2">
                  <button onClick={() => call({ op: 'goal.step', id: g.id, delta: -1 })} disabled={g.current <= 0} aria-label="Kurangi 1" className="grid h-8 w-8 place-items-center rounded-lg bg-ink/5 transition hover:bg-ink/10 active:scale-90 disabled:opacity-40"><FiMinus size={14} /></button>
                  <button onClick={() => call({ op: 'goal.step', id: g.id, delta: 1 })} aria-label="Tambah 1" className="grid h-8 w-8 place-items-center rounded-lg bg-moss/10 text-moss transition hover:bg-moss/20 active:scale-90"><FiPlus size={14} /></button>
                  <button onClick={() => call({ op: 'goal.step', id: g.id, delta: 5 })} className="rounded-lg bg-ink/5 px-2.5 py-1.5 text-xs transition hover:bg-ink/10 active:scale-95">+5</button>
                  {p.state !== 'done' && <button onClick={() => call({ op: 'goal.set', id: g.id, current: g.target })} className="ml-auto flex items-center gap-1 text-xs text-moss transition hover:underline"><FiCheckCircle size={13} />Tandai tercapai</button>}
                  {p.state === 'done' && <span className="ml-auto flex items-center gap-1 text-xs text-moss"><FiFlag size={13} />Selamat!</span>}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
