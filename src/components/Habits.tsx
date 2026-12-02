'use client';
import { useEffect, useState } from 'react';
import { FiCheck, FiPlus, FiTrash2, FiLock, FiRepeat } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import { addDays, wibDay } from '@/lib/taskx';
import { parseHabits, habitDays, habitStreak } from '@/lib/planx';
import { planCall } from '@/lib/planapi';
import { toast } from '@/lib/toast';

const field = 'rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-ink/40 hover:border-ink/20 focus:border-moss focus:ring-4 focus:ring-moss/15';
const EMOJI = ['✅', '💧', '🏃', '📖', '🧘', '😴', '🥗', '✍️', '🎯', '💻'];
const IDEAS: [string, string][] = [['💧', 'Minum 8 gelas air'], ['🏃', 'Olahraga 20 menit'], ['📖', 'Baca 10 halaman'], ['😴', 'Tidur sebelum 23:00']];
const DOW = ['M', 'S', 'S', 'R', 'K', 'J', 'S']; // Min..Sab

// HABIT TRACKER — kebiasaan hari ini. Bersifat pribadi: hanya pemilik yang melihatnya, walau foldernya tim.
export default function Habits({ wid, me, evs, onChange }: { wid: string; me: string; evs: Ev[]; onChange: () => void }) {
  const today = wibDay(); const habits = parseHabits(evs, me);
  const [name, setName] = useState(''); const [emoji, setEmoji] = useState(EMOJI[0]); const [busy, setBusy] = useState(false);
  const [opt, setOpt] = useState<Record<string, boolean>>({}); // centang sementara sebelum server menyusul
  useEffect(() => { setOpt({}); }, [evs]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const call = async (b: Record<string, unknown>) => { const ok = await planCall(wid, b); if (ok) onChange(); return ok; };
  const add = async (n: string, e: string) => {
    if (!n.trim()) { toast.warning('Tulis dulu nama kebiasaannya.'); return; }
    setBusy(true); const ok = await call({ op: 'habit.add', name: n, emoji: e }); setBusy(false); if (ok) setName('');
  };
  const on = (hid: string, day: string, set: Set<string>) => { const k = `${hid}:${day}`; return k in opt ? opt[k] : set.has(day); };
  const toggle = async (hid: string, day: string, cur: boolean) => {
    setOpt((o) => ({ ...o, [`${hid}:${day}`]: !cur }));
    const ok = await call({ op: 'habit.toggle', id: hid, day }); if (!ok) setOpt((o) => { const n = { ...o }; delete n[`${hid}:${day}`]; return n; });
  };
  const rows = habits.map((h) => { const days = habitDays(evs, h.id, me); return { h, days, ...habitStreak(days, today) }; });
  const doneToday = rows.filter((r) => on(r.h.id, today, r.days)).length; const pct = rows.length ? Math.round((doneToday / rows.length) * 100) : 0;
  const R = 26; const C = 2 * Math.PI * R;

  return (
    <section className="space-y-4" aria-label="Habit Tracker">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 font-medium"><FiRepeat className="text-moss" />Habit Tracker</h3>
        <p className="text-xs text-ink/50">Kebiasaan hari ini</p>
        <p className="ml-auto flex items-center gap-1 text-[11px] text-ink/40"><FiLock size={11} />Hanya kamu yang melihat ini</p>
      </div>

      {rows.length > 0 && (
        <div className="flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-ink/10">
          <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" className="stroke-ink/10" />
            <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-moss transition-[stroke-dashoffset] duration-700 ease-out" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
          </svg>
          <div><p className="font-mono text-2xl font-semibold tabular-nums">{doneToday}<span className="text-ink/40">/{rows.length}</span></p><p className="text-xs text-ink/55">{pct === 100 ? 'Semua kebiasaan hari ini selesai 🎉' : `${rows.length - doneToday} kebiasaan lagi untuk hari ini`}</p></div>
        </div>
      )}

      <div className="space-y-2.5">
        {rows.length === 0 && <p className="rounded-xl border border-dashed border-ink/10 px-3 py-8 text-center text-sm text-ink/45">Belum ada kebiasaan. Tambahkan satu di bawah, atau pilih ide cepat.</p>}
        {rows.map(({ h, days, cur, best }, i) => {
          const ok = on(h.id, today, days);
          return (
            <div key={h.id} style={{ animationDelay: `${i * 40}ms` }} className="a-rise flex flex-wrap items-center gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-ink/10">
              <button onClick={() => toggle(h.id, today, ok)} aria-pressed={ok} aria-label={`${ok ? 'Batalkan' : 'Selesaikan'} ${h.name} hari ini`} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg transition active:scale-90 ${ok ? 'bg-moss text-white' : 'bg-ink/5 hover:bg-moss/10'}`}>{ok ? <FiCheck size={20} /> : h.emoji}</button>
              <div className="min-w-0 flex-1"><p className={`truncate font-medium ${ok ? 'text-ink/45 line-through' : ''}`}>{h.name}</p><p className="text-xs text-ink/50">{cur > 0 ? `🔥 ${cur} hari beruntun` : 'Belum ada rentetan'} · terbaik {best}</p></div>
              <div className="flex gap-1" aria-label="7 hari terakhir">
                {week.map((d) => { const v = on(h.id, d, days); return (
                  <button key={d} onClick={() => toggle(h.id, d, v)} title={d} aria-label={`${d}: ${v ? 'selesai' : 'belum'}`} className="flex flex-col items-center gap-1">
                    <span className="text-[9px] text-ink/35">{DOW[new Date(`${d}T00:00:00Z`).getUTCDay()]}</span>
                    <span className={`h-3.5 w-3.5 rounded-full transition ${v ? 'bg-moss' : 'bg-ink/10 hover:bg-ink/20'} ${d === today ? 'ring-2 ring-moss/40' : ''}`} />
                  </button>
                ); })}
              </div>
              <button onClick={() => { if (confirm(`Hapus kebiasaan “${h.name}” beserta riwayatnya?`)) call({ op: 'habit.del', id: h.id }); }} aria-label="Hapus kebiasaan" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/35 transition hover:bg-rose-500/10 hover:text-rose-500"><FiTrash2 size={14} /></button>
            </div>
          );
        })}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); add(name, emoji); }} className="space-y-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10">
        <div className="flex gap-2">
          <input className={`${field} min-w-0 flex-1`} placeholder="Kebiasaan baru…" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <button disabled={busy} className="flex items-center gap-1.5 rounded-xl bg-moss px-4 py-2.5 text-sm text-white transition active:scale-95 disabled:opacity-60"><FiPlus size={15} />Tambah</button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih ikon">{EMOJI.map((e) => <button type="button" key={e} onClick={() => setEmoji(e)} aria-pressed={emoji === e} className={`grid h-8 w-8 place-items-center rounded-lg text-base transition active:scale-90 ${emoji === e ? 'bg-moss/20 ring-2 ring-moss/50' : 'bg-ink/5 hover:bg-ink/10'}`}>{e}</button>)}</div>
        {rows.length < 3 && <div className="flex flex-wrap gap-1.5 text-xs"><span className="text-ink/45">Ide cepat:</span>{IDEAS.map(([e, n]) => <button type="button" key={n} onClick={() => add(n, e)} className="rounded-full bg-ink/5 px-2.5 py-1 transition hover:bg-moss/10 hover:text-moss">{e} {n}</button>)}</div>}
      </form>
    </section>
  );
}
