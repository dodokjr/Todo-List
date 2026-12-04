'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiTrash2 } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';

type Level = 'error' | 'warning';
type Data = {
  server: { uptimeSec: number; cpuPct: number; lagMs: number; rssMB: number; heapUsedMB: number; heapTotalMB: number; ramUsedMB: number; ramTotalMB: number; load: number[]; cores: number; node: string; platform: string; env: string };
  db: { at: number; list: { name: string; used: boolean; ok: boolean; ms: number; error: string }[] };
  issues: { level: Level; text: string }[];
  logs: { id: number; level: Level; source: string; message: string; detail: string; count: number; first: number; last: number }[];
  events: { at: number; type: string; text: string }[];
};

const box = 'rounded-xl border border-ink/10 bg-card p-4';
const when = (t: number) => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dur = (s: number) => (s >= 86400 ? `${Math.floor(s / 86400)} h ${Math.floor((s % 86400) / 3600)} j` : s >= 3600 ? `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m` : `${Math.floor(s / 60)} m ${s % 60} d`);
const tone = (l: Level) => (l === 'error' ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400');
const Icon = ({ level }: { level: Level }) => (level === 'error' ? <FiAlertCircle className="mt-0.5 shrink-0" /> : <FiAlertTriangle className="mt-0.5 shrink-0" />);

export default function DevMonitor() {
  const [d, setD] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState<'all' | Level>('all');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dev/monitor', { cache: 'no-store' });
      if (r.status === 403) { window.location.href = '/developer/login'; return; }
      if (!r.ok) throw new Error();
      setD(await r.json()); setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); return everyVisible(load, 10000); }, [load]);

  async function clear() {
    if (!confirm('Kosongkan semua log error dan warning?')) return;
    const r = await fetch('/api/dev/monitor', { method: 'DELETE' }).catch(() => null);
    if (r?.ok) { toast.success('Log dikosongkan.'); load(); } else toast.error('Gagal mengosongkan log.');
  }

  if (!d) return <p className="py-20 text-center text-sm text-ink/50">{failed ? 'Gagal memuat data monitor.' : 'Memuat data…'}</p>;

  const s = d.server;
  const key = q.trim().toLowerCase();
  const logs = d.logs.filter((l) => (level === 'all' || l.level === level) && (!key || `${l.message} ${l.source} ${l.detail}`.toLowerCase().includes(key)));
  const total = (l: Level) => d.logs.filter((x) => x.level === l).reduce((a, x) => a + x.count, 0);
  const worst: Level | null = d.issues.some((i) => i.level === 'error') ? 'error' : d.issues.length ? 'warning' : null;
  const stats: [string, string, string][] = [
    ['Server menyala', dur(s.uptimeSec), `${s.env} · Node ${s.node}`],
    ['CPU proses', `${s.cpuPct}%`, `load ${s.load.join(' / ')} · ${s.cores} inti`],
    ['Memori proses', `${s.rssMB} MB`, `heap ${s.heapUsedMB} / ${s.heapTotalMB} MB`],
    ['RAM mesin', `${Math.round((s.ramUsedMB / s.ramTotalMB) * 100)}%`, `${s.ramUsedMB} / ${s.ramTotalMB} MB · ${s.platform}`],
  ];

  return (
    <div className="space-y-4">
      {failed && <p className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-500">Server tidak merespons. Data di bawah adalah data terakhir.</p>}

      <section className={box}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <span className={`h-2.5 w-2.5 rounded-full motion-safe:animate-pulse ${worst === 'error' ? 'bg-rose-500' : worst ? 'bg-amber-500' : 'bg-moss'}`} />
          {worst === 'error' ? 'Ada masalah yang perlu ditangani' : worst ? 'Ada peringatan' : 'Semua normal'}
        </h2>
        <ul className="space-y-2">
          {d.issues.map((i) => <li key={i.text} className={`flex items-start gap-2 break-words rounded-lg px-3 py-2 text-sm ${tone(i.level)}`}><Icon level={i.level} />{i.text}</li>)}
          {!d.issues.length && <li className="flex items-center gap-2 text-sm text-moss"><FiCheckCircle />Tidak ada masalah terdeteksi.</li>}
        </ul>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([k, v, sub]) => <div key={k} className={box}><p className="text-xs text-ink/55">{k}</p><p className="mt-1 font-display text-2xl font-semibold tabular-nums">{v}</p><p className="mt-0.5 text-[11px] text-ink/45">{sub}</p></div>)}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {d.db.list.map((p) => (
          <div key={p.name} className={box}>
            <div className="flex items-center justify-between">
              <p className="font-medium">{p.name}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs ${!p.used ? 'bg-ink/10 text-ink/55' : p.ok ? 'bg-moss/15 text-moss' : 'bg-rose-500/15 text-rose-500'}`}>{!p.used ? 'Tidak dipakai' : p.ok ? `Terhubung · ${p.ms} ms` : 'Gagal'}</span>
            </div>
            {p.error && <p className="mt-2 break-words text-xs text-rose-500">{p.error}</p>}
            <p className="mt-2 text-[11px] text-ink/45">Dicek {when(d.db.at)}</p>
          </div>
        ))}
      </div>

      <section className={box}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Log error & warning</h2>
          {([['all', 'Semua'], ['error', `Error (${total('error')})`], ['warning', `Warning (${total('warning')})`]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setLevel(id)} aria-pressed={level === id} className={`rounded-full border px-3 py-1 text-xs transition ${level === id ? 'border-moss bg-moss/15 text-moss' : 'border-ink/15 hover:bg-ink/5'}`}>{label}</button>
          ))}
          <button onClick={clear} disabled={!d.logs.length} className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1 text-xs text-rose-500 hover:bg-rose-500/10 disabled:opacity-40"><FiTrash2 />Kosongkan</button>
        </div>
        <input className="inp mb-3" placeholder="Cari pesan atau sumber…" aria-label="Cari log" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="max-h-[28rem] space-y-2 overflow-y-auto">
          {logs.map((l) => (
            <li key={l.id} className="rounded-lg border border-ink/10">
              <details>
                <summary className="flex cursor-pointer items-start gap-2 p-3 text-sm">
                  <span className={`flex items-start rounded p-1 ${tone(l.level)}`}><Icon level={l.level} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{l.message}</span>
                    <span className="text-[11px] text-ink/45">{l.source} · {when(l.last)}{l.count > 1 ? ` · ${l.count}× sejak ${when(l.first)}` : ''}</span>
                  </span>
                </summary>
                <pre className="overflow-x-auto border-t border-ink/10 p-3 text-xs text-ink/65">{l.detail || 'Tidak ada detail.'}</pre>
              </details>
            </li>
          ))}
          {!logs.length && <li className="py-6 text-center text-sm text-ink/45">Tidak ada log.</li>}
        </ul>
      </section>

      {d.events.length > 0 && (
        <section className={box}>
          <h2 className="mb-3 font-semibold">Kejadian database</h2>
          <ul className="space-y-1.5 text-sm">{d.events.map((e, i) => <li key={`${e.at}-${i}`} className="flex gap-3"><span className="shrink-0 text-xs text-ink/45">{when(e.at)}</span><span className="break-words">{e.text}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
