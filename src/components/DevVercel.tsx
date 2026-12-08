'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiAlertCircle, FiExternalLink } from 'react-icons/fi';
import { everyVisible } from '@/lib/visible';
import { LV, level, rate } from '@/lib/status';

type Dep = { id: string; name: string; url: string; state: string; target: string; created: number; ready: number; building: number; commit: string; ref: string; sha: string; error: string; inspector: string; current: boolean };
type Traffic = {
  deploymentId: string; sampleFrom: number; sampleTo: number; rows: number; requests: number;
  status: { s2: number; s3: number; s4: number; s5: number };
  minutes: { t: number; req: number; err: number }[];
  routes: { route: string; n: number; err: number }[];
  errors: { at: number; level: string; source: string; path: string; status: number; message: string }[];
  note: string;
};
type V =
  | { configured: false; missing: string[] }
  | { configured: true; at: number; instance: { env: string; region: string; deployment: string; sha: string }; deployments: Dep[]; traffic: Traffic | null; error: string; trafficError: string };

const box = 'rounded-xl border border-ink/10 bg-card p-4';
const when = (t: number) => (t ? new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-');
const hm = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const stateTone = (s: string) => (s === 'READY' ? 'bg-moss/15 text-moss' : s === 'ERROR' || s === 'CANCELED' || s === 'BLOCKED' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400');
const buildSec = (d: Dep) => (d.ready && d.building ? Math.round((d.ready - d.building) / 1000) : 0);

export default function DevVercel() {
  const [v, setV] = useState<V | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dev/vercel', { cache: 'no-store' });
      if (r.status === 403) { window.location.href = '/developer/login'; return; }
      if (!r.ok) throw new Error();
      setV(await r.json()); setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); return everyVisible(load, 30000); }, [load]);

  if (!v) return <section className={box}><h2 className="font-semibold">Vercel</h2><p className="mt-2 text-sm text-ink/50">{failed ? 'Gagal memuat data Vercel.' : 'Memuat data Vercel…'}</p></section>;

  if (!v.configured) {
    return (
      <section className={box}>
        <h2 className="font-semibold">Vercel</h2>
        <p className="mt-2 text-sm text-ink/60">Belum dikonfigurasi. Isi variabel berikut di environment: <code className="rounded bg-ink/10 px-1.5 py-0.5 text-xs">{v.missing.join(', ')}</code>. <code className="rounded bg-ink/10 px-1.5 py-0.5 text-xs">VERCEL_TEAM_ID</code> hanya perlu bila project milik team.</p>
      </section>
    );
  }

  const t = v.traffic;
  const max = t ? Math.max(1, ...t.minutes.map((m) => m.req)) : 1;
  const pct = t ? rate(t.requests, t.status.s5) : 0;
  const lv = LV[level(pct)];
  const failedDeploy = v.deployments[0] && ['ERROR', 'CANCELED', 'BLOCKED'].includes(v.deployments[0].state);

  return (
    <>
      <section className={box}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Deployment Vercel</h2>
          <span className="text-[11px] text-ink/45">{v.instance.env ? `${v.instance.env} · ${v.instance.region || '-'} · ${v.instance.sha || '-'} · ` : 'lokal · '}diperbarui {when(v.at)}</span>
        </div>
        {v.error && <p className="mb-3 flex items-start gap-2 break-words rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-500"><FiAlertCircle className="mt-0.5 shrink-0" />{v.error}</p>}
        {failedDeploy && <p className="mb-3 flex items-start gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-500"><FiAlertCircle className="mt-0.5 shrink-0" />Deployment terbaru gagal ({v.deployments[0].state}). {v.deployments[0].error}</p>}
        <ul className="space-y-2">
          {v.deployments.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ink/10 px-3 py-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-xs ${stateTone(d.state)}`}>{d.state}</span>
              <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs">{d.target}</span>
              {d.current && <span className="rounded-full bg-moss/15 px-2 py-0.5 text-xs text-moss">aktif di instance ini</span>}
              <span className="min-w-0 flex-1 truncate" title={d.commit}>{d.commit || d.name}</span>
              <span className="text-[11px] text-ink/45">{[d.ref, d.sha, buildSec(d) ? `build ${buildSec(d)} dtk` : '', when(d.created)].filter(Boolean).join(' · ')}</span>
              {d.inspector && <a href={d.inspector} target="_blank" rel="noopener noreferrer" aria-label="Buka di Vercel" className="text-ink/50 hover:text-moss"><FiExternalLink /></a>}
            </li>
          ))}
          {!v.deployments.length && !v.error && <li className="py-4 text-center text-sm text-ink/45">Belum ada deployment.</li>}
        </ul>
      </section>

      <section className={box}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Trafik Vercel</h2>
          {t && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${lv.badge}`}>{lv.label} · {pct}%</span>}
          {t && <span className="text-[11px] text-ink/45">cuplikan {t.sampleFrom ? `${hm(t.sampleFrom)}–${hm(t.sampleTo)}` : '-'} · {t.rows} baris log</span>}
        </div>
        {v.trafficError && <p className="mb-3 flex items-start gap-2 break-words rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400"><FiAlertCircle className="mt-0.5 shrink-0" />{v.trafficError}</p>}
        {t && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-5">
              {([['Permintaan', t.requests], ['2xx', t.status.s2], ['3xx', t.status.s3], ['4xx', t.status.s4], ['5xx', t.status.s5]] as const).map(([k, n]) => (
                <div key={k} className="rounded-lg border border-ink/10 p-3"><p className="text-xs text-ink/55">{k}</p><p className={`font-display text-xl font-semibold tabular-nums ${k === '5xx' && n ? 'text-rose-500' : ''}`}>{n}</p></div>
              ))}
            </div>

            <div>
              <p className="mb-1 text-xs text-ink/55">Permintaan per menit (60 menit terakhir)</p>
              <div className="flex h-20 items-end gap-px" role="img" aria-label="Grafik permintaan per menit">
                {t.minutes.map((m) => (
                  <span key={m.t} title={`${hm(m.t)} · ${m.req} permintaan${m.err ? `, ${m.err} error` : ''}`} className={`flex-1 rounded-t-sm ${m.req ? LV[level(rate(m.req, m.err))].bar : 'bg-ink/10'}`} style={{ height: `${m.req ? Math.max(4, (m.req / max) * 100) : 2}%` }} />
                ))}
              </div>
            </div>

            {!!t.routes.length && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-ink/55"><tr><th className="pb-1 font-normal">Rute</th><th className="pb-1 text-right font-normal">Permintaan</th><th className="pb-1 text-right font-normal">5xx</th></tr></thead>
                  <tbody>{t.routes.map((r) => <tr key={r.route} className="border-t border-ink/10"><td className="max-w-[24rem] truncate py-1.5 pr-3 font-mono text-xs" title={r.route}>{r.route}</td><td className="py-1.5 text-right tabular-nums">{r.n}</td><td className={`py-1.5 text-right tabular-nums ${r.err ? 'text-rose-500' : 'text-ink/40'}`}>{r.err}</td></tr>)}</tbody>
                </table>
              </div>
            )}

            <div>
              <p className="mb-1 text-xs text-ink/55">Error runtime terbaru</p>
              <ul className="max-h-72 space-y-2 overflow-y-auto">
                {t.errors.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="rounded-lg border border-ink/10 p-3 text-sm">
                    <span className="block break-words">{e.message || `Respons ${e.status}`}</span>
                    <span className="text-[11px] text-ink/45">{[e.source, e.path, e.status ? String(e.status) : '', when(e.at)].filter(Boolean).join(' · ')}</span>
                  </li>
                ))}
                {!t.errors.length && <li className="py-4 text-center text-sm text-ink/45">Tidak ada error di cuplikan ini.</li>}
              </ul>
            </div>
            <p className="text-[11px] text-ink/45">{t.note}</p>
          </div>
        )}
      </section>
    </>
  );
}
