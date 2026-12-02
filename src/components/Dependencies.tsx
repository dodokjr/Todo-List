'use client';
import { useState } from 'react';
import { FiGitMerge, FiLock, FiPlay, FiX, FiCheck, FiLink2, FiChevronDown } from 'react-icons/fi';
import type { Ev } from '@/lib/types';
import type { T } from './t';
import Select from './Select';
import { parseDeps, buildDepGraph, wouldCycle, type DepNode } from '@/lib/planx';
import { planCall } from '@/lib/planapi';
import { BAR } from './t';

const ST: Record<string, string> = { todo: 'Akan dikerjakan', doing: 'Sedang berjalan' };

// TASK DEPENDENCY — urutan pekerjaan: tugas B baru bisa jalan setelah tugas A selesai.
export default function Dependencies({ wid, tasks, evs, today, onChange, onOpen }: { wid: string; tasks: T[]; evs: Ev[]; today: string; onChange: () => void; onOpen: (t: { id: string; title: string }) => void }) {
  const deps = parseDeps(evs); const nodes = buildDepGraph(tasks, deps);
  const [all, setAll] = useState(false);
  const save = async (taskId: string, next: string[]) => { if (await planCall(wid, { op: 'dep.set', taskId, deps: next })) onChange(); };
  const linked = nodes.filter((n) => n.linked); const solo = nodes.filter((n) => !n.linked);
  const maxLv = linked.length ? Math.max(...linked.map((n) => n.level)) : 0;
  const ready = linked.filter((n) => !n.blockers.length).length; const blocked = linked.filter((n) => n.blockers.length).length;
  const sortN = (a: DepNode, b: DepNode) => (a.t.due || '9').localeCompare(b.t.due || '9') || a.t.title.localeCompare(b.t.title, 'id');
  const layers = Array.from({ length: maxLv + 1 }, (_, i) => linked.filter((n) => n.level === i).sort(sortN)).filter((l) => l.length);

  const card = (n: DepNode) => {
    const cur = deps.get(n.t.id) || [];
    // Kandidat prasyarat: tugas aktif lain yang tidak membuat lingkaran dan belum terpasang
    const opts = [{ value: '', label: '+ Tambah prasyarat…' }, ...tasks.filter((o) => o.status !== 'done' && o.id !== n.t.id && !cur.includes(o.id) && !wouldCycle(deps, n.t.id, o.id)).map((o) => ({ value: o.id, label: o.title.length > 48 ? o.title.slice(0, 47) + '…' : o.title }))];
    const late = !!n.t.due && n.t.due < today;
    return (
      <div key={n.t.id} className="space-y-2.5 rounded-2xl bg-card p-3.5 ring-1 ring-ink/10">
        <div className="flex items-start gap-2.5">
          <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${BAR[n.t.priority] || 'bg-ink/30'}`} title={`Prioritas ${n.t.priority}`} />
          <button onClick={() => onOpen(n.t)} className="min-w-0 flex-1 break-words text-left font-medium leading-snug hover:underline" title="Buka di papan">{n.t.title}</button>
          {n.blockers.length > 0 ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300"><FiLock size={11} />Terblokir</span> : <span className="flex shrink-0 items-center gap-1 rounded-full bg-moss/15 px-2 py-0.5 text-[11px] font-medium text-moss"><FiPlay size={11} />Siap</span>}
        </div>
        <p className="text-xs text-ink/50">{ST[n.t.status] || n.t.status}{n.t.due && <span className={late ? 'font-medium text-rose-500' : ''}> · tenggat {n.t.due}</span>}</p>
        {(cur.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink/45">Butuh:</span>
            {cur.map((id) => { const r = tasks.find((x) => x.id === id); if (!r) return null; const d = r.status === 'done'; return (
              <span key={id} className={`flex items-center gap-1 rounded-full py-0.5 pl-2 pr-1 ${d ? 'bg-moss/10 text-moss' : 'bg-ink/10'}`}>
                {d && <FiCheck size={11} />}<span className={`max-w-[11rem] truncate ${d ? 'line-through' : ''}`}>{r.title}</span>
                <button onClick={() => save(n.t.id, cur.filter((x) => x !== id))} aria-label={`Lepas prasyarat ${r.title}`} className="grid h-4 w-4 place-items-center rounded-full transition hover:bg-ink/15"><FiX size={10} /></button>
              </span>
            ); })}
          </div>
        )}
        {n.blocks.length > 0 && <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink/50"><FiLink2 size={12} />Membuka: {n.blocks.map((b) => b.title).join(', ')}</p>}
        <Select compact label={`Tambah prasyarat untuk ${n.t.title}`} value="" options={opts} onChange={(v) => { if (v) save(n.t.id, [...cur, v]); }} />
      </div>
    );
  };

  return (
    <section className="space-y-5" aria-label="Task Dependency">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 font-medium"><FiGitMerge className="text-moss" />Task Dependency</h3>
        <p className="text-xs text-ink/50">Urutan pekerjaan · {linked.length ? `${ready} siap, ${blocked} terblokir, ${layers.length} tahap` : 'belum ada tugas yang saling terhubung'}</p>
      </div>
      {tasks.filter((t) => t.status !== 'done').length === 0 && <p className="rounded-xl border border-dashed border-ink/10 px-3 py-10 text-center text-sm text-ink/45">Belum ada tugas aktif.</p>}
      {linked.length === 0 && solo.length > 0 && <p className="rounded-xl bg-ink/5 px-3.5 py-3 text-sm text-ink/60">Pilih satu tugas di bawah, lalu tambahkan <b>prasyarat</b>: tugas yang harus selesai lebih dulu. Urutan pengerjaan akan tersusun otomatis.</p>}

      {layers.map((l, i) => (
        <div key={i} className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-ink/50"><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] text-white ${i === 0 ? 'bg-moss' : 'bg-ink/40'}`}>{i + 1}</span>Tahap {i + 1}<span className="font-normal normal-case tracking-normal text-ink/40">{i === 0 ? '· bisa dikerjakan sekarang' : '· menunggu tahap sebelumnya'}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">{l.map((n) => card(n))}</div>
        </div>
      ))}

      {solo.length > 0 && (
        <div className="space-y-2.5">
          <button onClick={() => setAll((v) => !v)} className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-ink/50 transition hover:text-ink"><FiChevronDown size={14} className={`transition ${all || !linked.length ? '' : '-rotate-90'}`} />Belum terhubung ({solo.length})</button>
          {(all || !linked.length) && <div className="grid gap-3 sm:grid-cols-2">{solo.sort(sortN).slice(0, 30).map((n) => card(n))}</div>}
        </div>
      )}
    </section>
  );
}
