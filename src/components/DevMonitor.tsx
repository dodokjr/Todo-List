'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiCpu, FiClock, FiHardDrive, FiTrash2, FiActivity, FiSearch } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';
import DevVercel from './DevVercel';
import { LV, level as levelOf, rate } from '@/lib/status';
import { Card, Empty, Loading, Pill, Ring, Stat, danger, surface, TONE } from './DevUi';

type Level = 'error' | 'warning';
type Data = {
  server: { uptimeSec: number; cpuPct: number; lagMs: number; rssMB: number; heapUsedMB: number; heapTotalMB: number; ramUsedMB: number; ramTotalMB: number; load: number[]; cores: number; node: string; platform: string; env: string };
  db: { at: number; list: { name: string; used: boolean; ok: boolean; ms: number; error: string }[] };
  issues: { level: Level; text: string }[];
  logs: { id: number; level: Level; source: string; message: string; detail: string; count: number; first: number; last: number }[];
  events: { at: number; type: string; text: string }[];
  traffic: { minutes: { t: number; req: number; err: number }[]; req60: number; err60: number; p95: number };
};

const when = (t: number) => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dur = (s: number) => (s >= 86400 ? `${Math.floor(s / 86400)} h ${Math.floor((s % 86400) / 3600)} j` : s >= 3600 ? `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m` : `${Math.floor(s / 60)} m ${s % 60} d`);
const tone = (l: Level) => (l === 'error' ? TONE.bad : TONE.warn);
const Icon = ({ level }: { level: Level }) => (level === 'error' ? <FiAlertCircle className="mt-0.5 shrink-0" /> : <FiAlertTriangle className="mt-0.5 shrink-0" />);
const RING = { up: 'text-moss', warn: 'text-amber-500', error: 'text-rose-500', down: 'text-ink/30' } as const;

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

  if (!d) return failed ? <p className="py-24 text-center text-sm text-ink/50">Gagal memuat data monitor.</p> : <Loading />;

  const s = d.server;
  const key = q.trim().toLowerCase();
  const logs = d.logs.filter((l) => (level === 'all' || l.level === level) && (!key || `${l.message} ${l.source} ${l.detail}`.toLowerCase().includes(key)));
  const total = (l: Level) => d.logs.filter((x) => x.level === l).reduce((a, x) => a + x.count, 0);
  // Status trafik: bila server tidak merespons = down 0%; selain itu persen permintaan sukses 60 menit terakhir
  const pct = failed ? 0 : rate(d.traffic.req60, d.traffic.err60);
  const lvKey = levelOf(pct);
  const lv = LV[lvKey];
  const peak = Math.max(1, ...d.traffic.minutes.map((m) => m.req));
  const worst: Level | null = d.issues.some((i) => i.level === 'error') ? 'error' : d.issues.length ? 'warning' : null;
  const ramPct = Math.round((s.ramUsedMB / s.ramTotalMB) * 100);

  return (
    <div className="space-y-4">
      {failed && <p className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400"><FiAlertCircle />Server tidak merespons. Data di bawah adalah data terakhir.</p>}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Status trafik server" hint="Persentase permintaan sukses dalam 60 menit terakhir"
          aside={<span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${lv.badge}`}><span className={`h-2 w-2 rounded-full ${lv.dot} ${failed ? '' : 'motion-safe:animate-pulse'}`} />{lv.label}</span>}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Ring pct={pct} className={RING[lvKey as keyof typeof RING]}>
              <div className="text-center"><p className="font-display text-3xl font-semibold tabular-nums">{pct}<span className="text-base text-ink/50">%</span></p><p className="text-[11px] text-ink/45">sukses</p></div>
            </Ring>
            <div className="min-w-0 flex-1">
              <div className="flex h-20 items-end gap-px" role="img" aria-label={`Status ${lv.label}, ${pct} persen permintaan sukses dalam 60 menit terakhir`}>
                {d.traffic.minutes.map((m) => {
                  const p = failed ? 0 : rate(m.req, m.err);
                  return <span key={m.t} title={`${new Date(m.t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · ${m.req} permintaan${m.err ? `, ${m.err} error (${p}% sukses)` : ''}`} className={`flex-1 rounded-t-sm transition-opacity hover:opacity-70 ${m.req || failed ? LV[levelOf(p)].bar : 'bg-ink/10'}`} style={{ height: `${m.req ? Math.max(6, (m.req / peak) * 100) : 4}%` }} />;
                })}
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-ink/40"><span>60 menit lalu</span><span>sekarang</span></div>
            </div>
          </div>
          <p className="mt-4 text-sm text-ink/65">
            {failed ? 'Server tidak merespons.' : <><b className="font-semibold text-ink">{d.traffic.req60}</b> permintaan, <b className="font-semibold text-ink">{d.traffic.err60}</b> error 5xx{d.traffic.req60 ? '' : ' (belum ada trafik)'}.</>} Latensi p95 <b className="font-semibold text-ink">{d.traffic.p95} ms</b>.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-ink/[0.06] pt-3 text-[11px] text-ink/50">
            {([['up', 'Di atas 50% sukses'], ['warn', '25 sampai 50%'], ['error', 'Di bawah 25%'], ['down', '0%, down']] as const).map(([k, t]) => <li key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${LV[k].dot}`} />{t}</li>)}
          </ul>
        </Card>

        <Card title={worst === 'error' ? 'Perlu ditangani' : worst ? 'Ada peringatan' : 'Semua normal'}
          aside={<span className={`h-2.5 w-2.5 rounded-full motion-safe:animate-pulse ${worst === 'error' ? 'bg-rose-500' : worst ? 'bg-amber-500' : 'bg-moss'}`} />}>
          <ul className="space-y-2">
            {d.issues.map((i) => <li key={i.text} className={`flex items-start gap-2 break-words rounded-xl px-3 py-2.5 text-sm ${tone(i.level)}`}><Icon level={i.level} />{i.text}</li>)}
            {!d.issues.length && <li className="flex items-center gap-2 rounded-xl bg-moss/10 px-3 py-2.5 text-sm text-moss"><FiCheckCircle />Tidak ada masalah terdeteksi.</li>}
          </ul>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<FiClock />} label="Server menyala" value={dur(s.uptimeSec)} sub={`${s.env} · Node ${s.node}`} />
        <Stat icon={<FiCpu />} label="CPU proses" value={`${s.cpuPct}%`} sub={`load ${s.load.join(' / ')} · ${s.cores} inti`} warn={s.cpuPct >= 90} />
        <Stat icon={<FiActivity />} label="Memori proses" value={`${s.rssMB} MB`} sub={`heap ${s.heapUsedMB} / ${s.heapTotalMB} MB`} />
        <Stat icon={<FiHardDrive />} label="RAM mesin" value={`${ramPct}%`} sub={`${s.ramUsedMB} / ${s.ramTotalMB} MB · ${s.platform}`} warn={ramPct >= 90} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {d.db.list.map((p) => (
          <div key={p.name} className={`${surface} flex items-start gap-3 p-4`}>
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${!p.used ? 'bg-ink/25' : p.ok ? 'bg-moss' : 'bg-rose-500'}`} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{p.name}</p>
                <Pill tone={!p.used ? 'mute' : p.ok ? 'ok' : 'bad'}>{!p.used ? 'Tidak dipakai' : p.ok ? `Terhubung · ${p.ms} ms` : 'Gagal'}</Pill>
              </div>
              {p.error && <p className="mt-2 break-words text-xs text-rose-500">{p.error}</p>}
              <p className="mt-1.5 text-xs text-ink/45">Dicek {when(d.db.at)}</p>
            </div>
          </div>
        ))}
      </div>

      <DevVercel />

      <Card title="Log error & warning" hint={`${d.logs.length} entri unik`}
        aside={<button onClick={clear} disabled={!d.logs.length} className={`${danger} !py-1.5 text-xs`}><FiTrash2 />Kosongkan</button>}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-ink/[0.05] p-1" role="group" aria-label="Filter level">
            {([['all', 'Semua'], ['error', `Error ${total('error')}`], ['warning', `Warning ${total('warning')}`]] as const).map(([id, label]) => (
              <button key={id} onClick={() => setLevel(id)} aria-pressed={level === id} className={`rounded-lg px-3 py-1 text-xs font-medium transition ${level === id ? 'bg-card text-ink shadow-sm' : 'text-ink/55 hover:text-ink'}`}>{label}</button>
            ))}
          </div>
          <div className="relative min-w-[12rem] flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input className="inp pl-9" placeholder="Cari pesan atau sumber…" aria-label="Cari log" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <ul className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
          {logs.map((l) => (
            <li key={l.id} className="rounded-xl border border-ink/[0.08] transition open:bg-ink/[0.02]">
              <details>
                <summary className="flex cursor-pointer list-none items-start gap-3 p-3 text-sm [&::-webkit-details-marker]:hidden">
                  <span className={`flex items-start rounded-lg p-1.5 ${tone(l.level)}`}><Icon level={l.level} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{l.message}</span>
                    <span className="text-xs text-ink/45">{l.source} · {when(l.last)}{l.count > 1 ? ` · ${l.count}× sejak ${when(l.first)}` : ''}</span>
                  </span>
                  {l.count > 1 && <Pill tone={l.level === 'error' ? 'bad' : 'warn'}>{l.count}×</Pill>}
                </summary>
                <pre className="overflow-x-auto border-t border-ink/[0.08] p-3 text-xs text-ink/65">{l.detail || 'Tidak ada detail.'}</pre>
              </details>
            </li>
          ))}
          {!logs.length && <li><Empty icon={<FiCheckCircle />}>Tidak ada log yang cocok.</Empty></li>}
        </ul>
      </Card>

      {d.events.length > 0 && (
        <Card title="Kejadian database">
          <ul className="relative space-y-3 border-l border-ink/10 pl-5 text-sm">
            {d.events.map((e, i) => (
              <li key={`${e.at}-${i}`} className="relative">
                <span className="absolute -left-[1.62rem] top-1.5 h-2 w-2 rounded-full bg-moss ring-4 ring-card" />
                <p className="break-words">{e.text}</p><p className="text-xs text-ink/45">{when(e.at)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}