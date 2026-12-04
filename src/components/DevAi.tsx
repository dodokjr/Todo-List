'use client';
import { useCallback, useEffect, useState } from 'react';
import { everyVisible } from '@/lib/visible';

type Count = { calls: number; errors: number; input: number; output: number; think: number; total: number };
type Data = {
  enabled: boolean; budget: number; today: string;
  days: (Count & { day: string })[];
  models: (Count & { name: string })[]; features: (Count & { name: string })[]; users: (Count & { name: string })[];
  recent: { at: number; model: string; feature: string; user: string; total: number; ok: boolean; ms: number }[];
};

const box = 'rounded-xl border border-ink/10 bg-card p-4';
const nf = (n: number) => n.toLocaleString('id-ID');
const FEATURE: Record<string, string> = { plan: 'AI Planner', summarize: 'Ringkas chat', focus: 'Saran fokus', chat: 'Chat AI', weekly: 'Laporan mingguan' };
const label = (n: string) => FEATURE[n] || n;

function Breakdown({ title, rows, name }: { title: string; rows: (Count & { name: string })[]; name?: (n: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <section className={box}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={i}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="truncate">{name ? name(r.name) : r.name}</span>
              <span className="shrink-0 font-mono text-xs text-ink/60">{nf(r.total)} · {nf(r.calls)}×</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-moss transition-all duration-700" style={{ width: `${(r.total / max) * 100}%` }} /></div>
          </li>
        ))}
        {!rows.length && <li className="py-3 text-center text-sm text-ink/45">Belum ada data.</li>}
      </ul>
    </section>
  );
}

export default function DevAi() {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dev/ai', { cache: 'no-store' });
      if (r.status === 403) { window.location.href = '/developer/login'; return; }
      if (!r.ok) throw new Error();
      setD(await r.json()); setError(false);
    } catch { setError(true); }
  }, []);
  useEffect(() => { load(); return everyVisible(load, 30000); }, [load]);

  if (!d) return <p className="py-20 text-center text-sm text-ink/50">{error ? 'Gagal memuat data token AI.' : 'Memuat data…'}</p>;

  const total = (n: number) => d.days.slice(-n).reduce((a, c) => a + c.total, 0);
  const calls = (n: number) => d.days.slice(-n).reduce((a, c) => a + c.calls, 0);
  const now = d.days[d.days.length - 1];
  const chart = d.days.slice(-14);
  const max = Math.max(1, ...chart.map((c) => c.total));
  const pct = d.budget ? (now.total / d.budget) * 100 : 0;
  const cards: [string, number, string][] = [
    ['Token hari ini', now.total, `${nf(now.calls)} panggilan · ${nf(now.errors)} gagal`],
    ['7 hari', total(7), `${nf(calls(7))} panggilan`],
    ['30 hari', total(30), `${nf(calls(30))} panggilan`],
    ['Masuk / keluar hari ini', now.input, `keluar ${nf(now.output)} · berpikir ${nf(now.think)}`],
  ];

  return (
    <div className="space-y-4">
      {!d.enabled && <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">GEMINI_API_KEY belum diisi, jadi fitur AI tidak aktif.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([k, v, sub]) => (
          <div key={k} className={box}><p className="text-xs text-ink/55">{k}</p><p className="mt-1 font-display text-2xl font-semibold tabular-nums">{nf(v)}</p><p className="mt-0.5 text-[11px] text-ink/45">{sub}</p></div>
        ))}
      </div>

      {d.budget > 0 && (
        <section className={box}>
          <div className="mb-1 flex justify-between text-xs"><span className="text-ink/65">Anggaran harian (peringatan saja)</span><span className="font-mono">{nf(now.total)} / {nf(d.budget)} · {pct.toFixed(0)}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/10"><div className={`h-full transition-all duration-700 ${pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-moss'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
        </section>
      )}

      <section className={box}>
        <h2 className="mb-3 font-semibold">Token 14 hari terakhir</h2>
        <div className="flex h-40 items-end gap-1.5">
          {chart.map((c) => (
            <div key={c.day} className="flex h-full flex-1 items-end" title={`${c.day}: ${nf(c.total)} token, ${nf(c.calls)} panggilan`}>
              <div className="w-full rounded-t bg-moss/70 transition-all duration-700 hover:bg-moss" style={{ height: `${c.total ? Math.max(3, (c.total / max) * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink/45"><span>{chart[0].day.slice(5)}</span><span>tertinggi {nf(chart.reduce((a, c) => Math.max(a, c.total), 0))}</span><span>{now.day.slice(5)}</span></div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown title="Per fitur (30 hari)" rows={d.features} name={label} />
        <Breakdown title="Per model (30 hari)" rows={d.models} />
        <Breakdown title="10 pengguna teratas" rows={d.users} />
      </div>

      <section className={`${box} overflow-x-auto`}>
        <h2 className="mb-3 font-semibold">Panggilan terakhir</h2>
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs text-ink/55"><tr><th className="py-2">Waktu</th><th>Pengguna</th><th>Fitur</th><th>Model</th><th className="text-right">Token</th><th className="text-right">Lama</th><th className="text-right">Status</th></tr></thead>
          <tbody>
            {d.recent.map((c, i) => (
              <tr key={`${c.at}-${i}`} className="border-t border-ink/5">
                <td className="py-2 text-xs text-ink/60">{new Date(c.at).toLocaleTimeString('id-ID')}</td>
                <td>{c.user}</td><td>{label(c.feature)}</td><td className="font-mono text-xs">{c.model}</td>
                <td className="text-right tabular-nums">{nf(c.total)}</td>
                <td className="text-right text-xs tabular-nums">{(c.ms / 1000).toFixed(1)} dtk</td>
                <td className={`text-right text-xs ${c.ok ? 'text-moss' : 'text-rose-500'}`}>{c.ok ? 'OK' : 'Gagal'}</td>
              </tr>
            ))}
            {!d.recent.length && <tr><td colSpan={7} className="py-6 text-center text-ink/45">Belum ada panggilan sejak server menyala.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
