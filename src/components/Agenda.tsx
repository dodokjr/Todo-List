'use client';
import { useMemo, useState } from 'react';
import { FiZap, FiClock, FiLock, FiCalendar, FiArrowRight, FiSun } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import type { T } from './t';
import { parseDeps, scheduleItems, planDay, hhmm, type Group, type Item } from '@/lib/planx';
import { BAR } from './t';

const G: [Group, string, string][] = [
  ['late', 'Terlambat', 'text-rose-500'], ['today', 'Hari ini', 'text-accent'], ['tomorrow', 'Besok', 'text-ink/70'],
  ['week', '7 hari ke depan', 'text-ink/70'], ['later', 'Nanti', 'text-ink/55'], ['nodate', 'Tanpa tenggat', 'text-ink/55'],
  ['notyet', 'Belum waktunya dimulai', 'text-ink/45'], ['waiting', 'Menunggu tugas lain', 'text-amber-600 dark:text-amber-300'],
];

// SMART SCHEDULING — agenda terdekat. Skor = prioritas + kedekatan tenggat + status + berapa banyak tugas lain yang terbuka bila ini selesai.
export default function Agenda({ tasks, evs, me, team, today, onOpen }: { tasks: T[]; evs: Ev[]; me: string; team: boolean; today: string; onOpen: (t: { id: string; title: string }) => void }) {
  const [mine, setMine] = useState(team);
  const deps = useMemo(() => parseDeps(evs), [evs]);
  const scope = tasks.filter((t) => !mine || !team || t.assignee === me || !t.assignee);
  const items = useMemo(() => scheduleItems(scope, deps, today), [scope, deps, today]);
  const now = new Date(); const { blocks, tomorrow } = useMemo(() => planDay(items, now.getHours() * 60 + now.getMinutes()), [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const focus = items.filter((i) => i.actionable).slice(0, 3);
  const by = (g: Group) => items.filter((i) => i.group === g);

  const row = (it: Item) => (
    <button key={it.t.id} onClick={() => onOpen(it.t)} className="flex w-full items-center gap-3 rounded-xl bg-card px-3.5 py-2.5 text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]" title="Buka di papan">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${BAR[it.t.priority] || 'bg-ink/30'}`} />
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{it.t.title}</span><span className="block truncate text-xs text-ink/50">{it.t.due ? `tenggat ${it.t.due}` : 'tanpa tenggat'}{it.reasons.length > 0 && ` · ${it.reasons.slice(0, 2).join(' · ')}`}</span></span>
      {!it.actionable && <FiLock size={13} className="shrink-0 text-ink/35" />}
    </button>
  );

  return (
    <section className="space-y-5" aria-label="Smart Scheduling">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="flex items-center gap-2 font-medium"><FiZap className="text-moss" />Smart Scheduling</h3>
        <p className="text-xs text-ink/50">Agenda terdekat, diurutkan otomatis</p>
        {team && (
          <div className="ml-auto flex rounded-xl bg-ink/5 p-1 text-xs" role="group" aria-label="Cakupan agenda">
            {([[true, 'Tugasku'], [false, 'Semua']] as const).map(([v, l]) => <button key={l} onClick={() => setMine(v)} aria-pressed={mine === v} className={`rounded-lg px-3 py-1.5 transition ${mine === v ? 'bg-moss text-white shadow-sm' : 'text-ink/70 hover:text-ink'}`}>{l}</button>)}
          </div>
        )}
      </div>

      {items.length === 0 && <p className="rounded-xl border border-dashed border-ink/10 px-3 py-10 text-center text-sm text-ink/45">Tidak ada agenda. Semua tugas sudah selesai 🎉</p>}

      {focus.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-ink/50"><FiArrowRight size={13} />Kerjakan berikutnya</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            {focus.map((it, i) => (
              <button key={it.t.id} onClick={() => onOpen(it.t)} style={{ animationDelay: `${i * 60}ms` }} className="a-rise space-y-1.5 rounded-2xl bg-card p-4 text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-moss text-xs font-semibold text-white">{i + 1}</span>
                <p className="break-words font-medium leading-snug">{it.t.title}</p>
                <p className="text-xs text-ink/55">{it.reasons.slice(0, 3).join(' · ') || 'Siap dikerjakan'}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {blocks.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-ink/50"><FiSun size={13} />{tomorrow ? 'Saran jadwal besok' : 'Saran jadwal hari ini'}<span className="font-normal normal-case tracking-normal text-ink/40">· 09:00–17:00, istirahat 12:00–13:00</span></h4>
          <ol className="space-y-1.5">
            {blocks.map((b) => (
              <li key={b.t.id} className="flex items-center gap-3 rounded-xl bg-moss/5 px-3.5 py-2.5 ring-1 ring-moss/15">
                <span className="flex w-24 shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-moss"><FiClock size={12} />{hhmm(b.from)}–{hhmm(b.to)}</span>
                <button onClick={() => onOpen(b.t)} className="min-w-0 flex-1 truncate text-left text-sm hover:underline">{b.t.title}</button>
                <span className="shrink-0 text-[11px] text-ink/40">{b.to - b.from} mnt</span>
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-ink/40">Perkiraan durasi mengikuti prioritas (tinggi 90, sedang 60, rendah 30 menit). Tugas yang masih menunggu tugas lain tidak dijadwalkan.</p>
        </div>
      )}

      {G.map(([g, label, tone]) => { const l = by(g); if (!l.length) return null; return (
        <div key={g} className="space-y-2">
          <h4 className={`flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide ${tone}`}><FiCalendar size={13} />{label}<span className="font-normal text-ink/40">({l.length})</span></h4>
          <div className="space-y-1.5">{l.slice(0, 15).map((it) => row(it))}{l.length > 15 && <p className="px-1 text-xs text-ink/40">+{l.length - 15} lainnya</p>}</div>
        </div>
      ); })}
    </section>
  );
}
