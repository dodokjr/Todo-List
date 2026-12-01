'use client';
import { useEffect, useState } from 'react';
import { FiZap, FiX, FiCheck } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { addDays } from '@/lib/taskx';

type Plan = { title: string; priority: 'low' | 'med' | 'high'; dueOffsetDays: number; labels: string[]; checklist: string[] };
const PR = { low: 'Rendah', med: 'Sedang', high: 'Tinggi' } as const;
const PC = { low: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', med: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', high: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' } as const;
const EX = ['Luncurkan website toko online bulan depan', 'Siapkan seminar proposal skripsi', 'Pindahan kantor ke lokasi baru'];

// Asisten AI (Gemini): pecah sebuah tujuan menjadi tugas + checklist + tenggat, lalu tambahkan yang dipilih ke folder ini
export default function AiPlanner({ wid, me, today, onClose, onAdded }: { wid: string; me: string; today: string; onClose: () => void; onAdded: () => void }) {
  const [goal, setGoal] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [plan, setPlan] = useState<Plan[] | null>(null); const [sel, setSel] = useState<boolean[]>([]); const [adding, setAdding] = useState(false);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h); }, [onClose]);

  const run = async () => {
    if (goal.trim().length < 4 || busy) return; setBusy(true); setErr(''); setPlan(null);
    try {
      const r = await fetch('/api/ai', { method: 'POST', body: JSON.stringify({ action: 'plan', wid, prompt: goal }) }); const d = await r.json().catch(() => ({}));
      if (!r.ok) setErr(d.error || 'Gagal membuat rencana.'); else { setPlan(d.tasks); setSel(d.tasks.map(() => true)); }
    } catch { setErr('Koneksi bermasalah.'); }
    setBusy(false);
  };
  const add = async () => {
    if (!plan) return; setAdding(true); let n = 0;
    for (const [i, p] of plan.entries()) {
      if (!sel[i]) continue;
      try { const r = await fetch(`/api/workspaces/${wid}/tasks`, { method: 'POST', body: JSON.stringify({ title: p.title, priority: p.priority, due: addDays(today, p.dueOffsetDays), assignee: me, labels: p.labels, checklist: p.checklist }) }); if (r.ok) n++; } catch {}
    }
    setAdding(false);
    if (n) { toast.success(`${n} tugas dari AI ditambahkan.`); onAdded(); onClose(); } else toast.error('Gagal menambahkan tugas.');
  };
  const count = sel.filter(Boolean).length;
  return (
    <div className="a-fade fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 backdrop-blur-sm sm:place-items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ai-t" className="a-sheet flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-ink/10 bg-card shadow-2xl">
        <header className="flex items-start gap-3 border-b border-ink/10 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-moss/10 text-moss"><FiZap /></span>
          <div className="min-w-0 flex-1"><h2 id="ai-t" className="font-display text-lg font-semibold">Asisten AI · Gemini</h2><p className="text-sm text-ink/60">Tulis tujuanmu, AI memecahnya jadi tugas, checklist, dan tenggat.</p></div>
          <button onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-xl text-ink/50 hover:bg-ink/5"><FiX /></button>
        </header>
        <div className="space-y-3 overflow-y-auto p-5">
          <textarea autoFocus value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={600} rows={3} placeholder="Contoh: Luncurkan website toko online bulan depan" aria-label="Tujuan atau proyek"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run(); }}
            className="w-full resize-none rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-base outline-none transition placeholder:text-ink/40 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm" />
          {!plan && !busy && <div className="flex flex-wrap gap-1.5">{EX.map((x) => <button key={x} onClick={() => setGoal(x)} className="rounded-full bg-ink/5 px-3 py-1.5 text-xs text-ink/70 transition hover:bg-moss/10 hover:text-moss active:scale-95">{x}</button>)}</div>}
          <button onClick={run} disabled={busy || goal.trim().length < 4} className="flex w-full items-center justify-center gap-2 rounded-xl bg-moss px-4 py-3 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50">
            {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />AI sedang menyusun…</> : <><FiZap size={15} />{plan ? 'Buat ulang rencana' : 'Buat rencana'}</>}
          </button>
          {err && <p role="alert" className="a-rise rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">{err}</p>}
          {plan && (
            <ul className="space-y-2" aria-label="Rencana tugas">
              {plan.map((p, i) => (
                <li key={i} className="a-rise" style={{ animationDelay: `${i * 40}ms` }}>
                  <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${sel[i] ? 'border-moss/40 bg-moss/[0.06]' : 'border-ink/10 opacity-60'}`}>
                    <input type="checkbox" className="sr-only" checked={sel[i] || false} onChange={() => setSel((s) => s.map((v, k) => (k === i ? !v : v)))} />
                    <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${sel[i] ? 'border-moss bg-moss text-white' : 'border-ink/30'}`}>{sel[i] && <FiCheck size={13} strokeWidth={3} />}</span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="block text-sm font-medium">{p.title}</span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`rounded-full px-2 py-0.5 font-medium ${PC[p.priority]}`}>{PR[p.priority]}</span>
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">Tenggat {addDays(today, p.dueOffsetDays).slice(5).split('-').reverse().join('/')}</span>
                        {p.labels.map((l) => <span key={l} className="rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-700 dark:text-sky-300">{l}</span>)}
                        {p.checklist.length > 0 && <span className="text-ink/50">{p.checklist.length} langkah</span>}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
        {plan && (
          <footer className="flex items-center gap-2 border-t border-ink/10 p-4">
            <p className="flex-1 text-xs text-ink/50">Penanggung jawab: kamu. Bisa diubah di kartu.</p>
            <button onClick={add} disabled={adding || !count} className="flex items-center gap-2 rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 active:scale-95 disabled:opacity-50">
              {adding && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}Tambahkan {count} tugas
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
