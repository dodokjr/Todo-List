'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiAlertTriangle, FiCalendar, FiCpu, FiTrendingUp, FiZap } from 'react-icons/fi';
import { everyVisible } from '@/lib/visible';
import { Card, Empty, Loading, Meter, Pill, Stat } from './DevUi';

type Count = { calls: number; errors: number; input: number; output: number; think: number; total: number };
type Data = {
  enabled: boolean; budget: number; today: string;
  days: (Count & { day: string })[];
  models: (Count & { name: string })[]; features: (Count & { name: string })[]; users: (Count & { name: string })[];
  recent: { at: number; model: string; feature: string; user: string; total: number; ok: boolean; ms: number }[];
};

const nf = (n: number) => n.toLocaleString('id-ID');
const FEATURE: Record<string, string> = { plan: 'AI Planner', summarize: 'Ringkas chat', focus: 'Saran fokus', chat: 'Chat AI', weekly: 'Laporan mingguan' };
const label = (n: string) => FEATURE[n] || n;

function Breakdown({ title, rows, name }: { title: string; rows: (Count & { name: string })[]; name?: (n: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <Card title={title}>
      <ul className="space-y-3.5">
        {rows.map((r, i) => (
          <li key={i}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{name ? name(r.name) : r.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-ink/55"><b className="font-semibold text-ink">{nf(r.total)}</b> · {nf(r.calls)}×</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.08]"><div className="h-full rounded-full bg-moss transition-all duration-700" style={{ width: `${(r.total / max) * 100}%` }} /></div>
          </li>
        ))}
        {!rows.length && <li><Empty>Belum ada data.</Empty></li>}
      </ul>
    </Card>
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

  if (!d) return error ? <p className="py-24 text-center text-sm text-ink/50">Gagal memuat data token AI.</p> : <Loading />;

  const total = (n: number) => d.days.slice(-n).reduce((a, c) => a + c.total, 0);
  const calls = (n: number) => d.days.slice(-n).reduce((a, c) => a + c.calls, 0);
  const now = d.days[d.days.length - 1];
  const chart = d.days.slice(-14);
  const max = Math.max(1, ...chart.map((c) => c.total));
  const pct = d.budget ? (now.total / d.budget) * 100 : 0;

  return (
    <div className="space-y-4">
      {!d.enabled && <p className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400"><FiAlertTriangle />GEMINI_API_KEY belum diisi, jadi fitur AI tidak aktif.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<FiZap />} label="Token hari ini" value={nf(now.total)} sub={`${nf(now.calls)} panggilan · ${nf(now.errors)} gagal`} warn={now.errors > 0 && now.errors >= now.calls / 2} />
        <Stat icon={<FiCalendar />} label="7 hari" value={nf(total(7))} sub={`${nf(calls(7))} panggilan`} />
        <Stat icon={<FiTrendingUp />} label="30 hari" value={nf(total(30))} sub={`${nf(calls(30))} panggilan`} />
        <Stat icon={<FiCpu />} label="Masuk hari ini" value={nf(now.input)} sub={`keluar ${nf(now.output)} · berpikir ${nf(now.think)}`} />
      </div>

      {d.budget > 0 && (
        <Card><Meter label="Anggaran harian (hanya peringatan)" used={now.total} limit={d.budget} /></Card>
      )}

      <Card title="Token 14 hari terakhir" hint={`Tertinggi ${nf(chart.reduce((a, c) => Math.max(a, c.total), 0))} token dalam sehari`}>
        <div className="flex h-44 items-end gap-1.5">
          {chart.map((c, i) => {
            const today = i === chart.length - 1;
            return (
              <div key={c.day} className="group relative flex h-full flex-1 items-end" title={`${c.day}: ${nf(c.total)} token, ${nf(c.calls)} panggilan`}>
                <div className={`w-full rounded-t-md transition-all duration-700 ${today ? 'bg-moss' : 'bg-moss/35 group-hover:bg-moss/70'}`} style={{ height: `${c.total ? Math.max(3, (c.total / max) * 100) : 0}%` }} />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink/45"><span>{chart[0].day.slice(5)}</span><span>{now.day.slice(5)} (hari ini)</span></div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown title="Per fitur · 30 hari" rows={d.features} name={label} />
        <Breakdown title="Per model · 30 hari" rows={d.models} />
        <Breakdown title="10 pengguna teratas" rows={d.users} />
      </div>

      <Card title="Panggilan terakhir" pad={false}>
        <div className="overflow-x-auto px-5 pb-4">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-xs text-ink/50"><tr className="border-b border-ink/[0.08]"><th className="py-2 font-medium">Waktu</th><th className="font-medium">Pengguna</th><th className="font-medium">Fitur</th><th className="font-medium">Model</th><th className="text-right font-medium">Token</th><th className="text-right font-medium">Lama</th><th className="text-right font-medium">Status</th></tr></thead>
            <tbody>
              {d.recent.map((c, i) => (
                <tr key={`${c.at}-${i}`} className="border-b border-ink/[0.05] last:border-0 hover:bg-ink/[0.02]">
                  <td className="py-2.5 text-xs text-ink/60">{new Date(c.at).toLocaleTimeString('id-ID')}</td>
                  <td>{c.user}</td><td>{label(c.feature)}</td><td className="font-mono text-xs text-ink/65">{c.model}</td>
                  <td className="text-right tabular-nums">{nf(c.total)}</td>
                  <td className="text-right text-xs tabular-nums text-ink/60">{(c.ms / 1000).toFixed(1)} dtk</td>
                  <td className="text-right"><Pill tone={c.ok ? 'ok' : 'bad'}>{c.ok ? 'OK' : 'Gagal'}</Pill></td>
                </tr>
              ))}
              {!d.recent.length && <tr><td colSpan={7}><Empty>Belum ada panggilan sejak server menyala.</Empty></td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}