'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiRefreshCw, FiDatabase, FiAlertTriangle, FiCheck } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';
import DevMaintenance from './DevMaintenance';
import { Card, Empty, Loading, Meter, Pill, Stat, ghost, surface } from './DevUi';

type Snap = {
  uptimeSec: number; total: number; errors: number; req60: number; err60: number; p50: number; p95: number; p99: number;
  minutes: { t: number; req: number; err: number; avg: number }[];
  routes: { route: string; n: number; err: number; avg: number; p95: number; max: number; last: number; lastAt: number }[];
  db: Record<'firestore' | 'sheets', { reads: number; writes: number; deletes: number; ops: number; errors: number; avg: number }>;
  quota: { reads: number; writes: number; deletes: number };
  failover: { mode: 'auto' | 'firestore' | 'sheets'; active: 'firestore' | 'sheets'; until: number; recovering: boolean; dirty: boolean; lastError: string; lastSync: string; events: { at: number; type: string; text: string }[] };
  config: { sheetsReady: boolean; driver: string; failoverOn: boolean; cooldownMin: number }; now: number;
};
type Stor = {
  at: number;
  firestore: { ok: boolean; skipped?: string; error?: string; limitMB: number; usedMB: number; tables: { name: string; docs: number; avgBytes: number; mb: number }[] };
  sheets: { ok: boolean; error?: string; limitCells: number; usedCells: number; tables: { name: string; rows: number; cells: number }[] };
  server: { rssMB: number; heapMB: number; uptimeSec: number };
};
const nf = (n: number) => n.toLocaleString('id-ID');
const dur = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m` : s >= 60 ? `${Math.floor(s / 60)} m ${s % 60} d` : `${s} d`);
const hm = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const th = 'py-2 font-medium';

export default function DevSystem() {
  const [s, setS] = useState<Snap | null>(null); const [st, setSt] = useState<Stor | null>(null); const [busy, setBusy] = useState(''); const [sl, setSl] = useState(false);
  const load = useCallback(async () => {
    try { const r = await fetch('/api/dev/system', { cache: 'no-store' }); if (r.status === 403) { window.location.href = '/developer/login'; return; } setS(await r.json()); } catch { /* coba lagi pada putaran berikutnya */ }
  }, []);
  const loadStor = useCallback(async (refresh = false) => {
    setSl(true);
    try { const r = await fetch(`/api/dev/system?storage=${refresh ? 'refresh' : '1'}`, { cache: 'no-store' }); if (r.ok) setSt(await r.json()); else toast.error('Gagal mengukur storage.'); } catch { toast.error('Koneksi bermasalah.'); }
    setSl(false);
  }, []);
  useEffect(() => { load(); return everyVisible(load, 5000); }, [load]);
  useEffect(() => { loadStor(); }, [loadStor]);

  const act = async (action: string, body: object = {}, ask?: string) => {
    if (ask && !confirm(ask)) return; setBusy(action);
    try {
      const r = await fetch('/api/dev/system', { method: 'POST', body: JSON.stringify({ action, ...body }) }); const d = await r.json().catch(() => ({}));
      if (r.ok) { toast.success(action.startsWith('sync') ? 'Sinkronisasi selesai.' : 'Tersimpan.'); load(); } else toast.error(d.error || 'Gagal.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy('');
  };
  if (!s) return <Loading />;
  const f = s.failover; const fs = s.db.firestore; const max = Math.max(1, ...s.minutes.map((m) => m.req)); const errRate = s.req60 ? (s.err60 / s.req60) * 100 : 0;
  const onSheets = f.active === 'sheets'; const left = f.until > s.now && f.until < Number.MAX_SAFE_INTEGER ? Math.ceil((f.until - s.now) / 1000) : 0;
  const MODES: [Snap['failover']['mode'], string, string][] = [['auto', 'Otomatis', 'Firestore, pindah ke Sheets saat limit'], ['firestore', 'Paksa Firestore', 'Tidak pernah pindah'], ['sheets', 'Paksa Sheets', 'Untuk uji / pemeliharaan']];

  return (
    <div className="space-y-4">
      <DevMaintenance />
      {/* Status database & failover */}
      <section className={`${surface} p-5 ${onSheets ? '!border-amber-500/40 bg-gradient-to-br from-amber-500/[0.07] to-transparent' : ''}`} aria-label="Status database">
        <div className="flex flex-wrap items-center gap-4">
          <span className={`grid h-12 w-12 place-items-center rounded-2xl text-xl ${onSheets ? 'bg-amber-500/20 text-amber-600' : 'bg-moss/15 text-moss'}`}><FiDatabase /></span>
          <div className="mr-auto">
            <p className="text-[13px] text-ink/55">Database aktif</p>
            <p className="flex items-center gap-2 font-display text-xl font-semibold">{onSheets || s.config.driver === 'sheets' ? 'Google Sheets' : 'Firestore'}{onSheets && <Pill tone="warn">failover</Pill>}</p>
          </div>
          {onSheets && f.mode === 'auto' && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">{f.recovering ? 'Menguji pemulihan Firestore…' : left ? `Tes Firestore lagi dalam ${dur(left)}` : 'Tes Firestore pada permintaan berikutnya'}</p>}
        </div>
        {!s.config.failoverOn || !s.config.sheetsReady ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-ink/5 p-3 text-sm text-ink/65"><FiAlertTriangle className="mt-0.5 shrink-0" />Failover otomatis nonaktif. Butuh DB_DRIVER=firestore, GOOGLE_SHEET_ID, GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, dan DB_FALLBACK tidak "off".</p>
        ) : (
          <>
            <div className="mt-5 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Mode database">
              {MODES.map(([id, t, sub]) => (
                <button key={id} role="radio" aria-checked={f.mode === id} disabled={!!busy || f.mode === id} onClick={() => act('mode', { mode: id }, id === 'sheets' ? 'Paksa semua permintaan ke Google Sheets? Pastikan Sheets sudah disinkronkan.' : undefined)} className={`relative rounded-xl border p-3.5 text-left text-sm transition ${f.mode === id ? 'border-moss bg-moss/10 ring-1 ring-moss' : 'border-ink/10 hover:bg-ink/5'}`}>
                  <span className="flex items-center justify-between font-medium">{t}{f.mode === id && <FiCheck className="text-moss" />}</span><span className="mt-0.5 block text-xs text-ink/55">{sub}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button className="btn flex items-center gap-2" disabled={!!busy || onSheets} onClick={() => act('sync-to-sheets', {}, 'Salin semua data Firestore ke Google Sheets? Memakai bacaan Firestore sebanyak jumlah dokumen.')}><FiRefreshCw className={busy === 'sync-to-sheets' ? 'animate-spin' : ''} />Sinkron Firestore → Sheets</button>
              <button className={ghost} disabled={!!busy} onClick={() => act('sync-to-firestore', {}, 'Salin data dari Google Sheets ke Firestore (menimpa dokumen dengan ID yang sama)?')}><FiRefreshCw className={busy === 'sync-to-firestore' ? 'animate-spin' : ''} />{busy === 'sync-to-firestore' ? 'Menyalin…' : 'Sinkron Sheets → Firestore'}</button>
              <p className="text-xs text-ink/50">Sinkron terakhir: {f.lastSync || 'belum pernah — jalankan sebelum membutuhkan failover'}</p>
            </div>
            {!f.lastSync && <p className="mt-3 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">Tab database di Sheets masih kosong sampai disinkronkan; tanpa itu, pengguna tidak bisa masuk saat failover.</p>}
            {f.dirty && <p className="mt-3 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">Ada data yang ditulis ke Sheets dan belum disalin ke Firestore (akan disalin otomatis saat Firestore pulih).</p>}
            {f.lastError && <p className="mt-3 break-words font-mono text-[11px] text-ink/45">Error terakhir: {f.lastError}</p>}
          </>
        )}
      </section>

      {/* Kuota */}
      <Card title="Kuota Firestore hari ini" hint="Perkiraan dari instance ini; reset tengah malam waktu Pasifik" label="Kuota Firestore">
        <div className="grid gap-5 md:grid-cols-3"><Meter label="Baca dokumen" used={fs.reads} limit={s.quota.reads} /><Meter label="Tulis dokumen" used={fs.writes} limit={s.quota.writes} /><Meter label="Hapus dokumen" used={fs.deletes} limit={s.quota.deletes} /></div>
        <p className="mt-4 text-xs text-ink/45">Batas bawaan paket gratis Spark; ubah lewat FIRESTORE_READ_QUOTA / FIRESTORE_WRITE_QUOTA / FIRESTORE_DELETE_QUOTA. Angka resmi ada di Firebase Console → Usage.</p>
      </Card>

      {/* Trafik */}
      <section aria-label="Trafik" className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Request 60 menit" value={nf(s.req60)} sub={`${nf(s.total)} sejak server hidup`} />
          <Stat label="Error 5xx (60 mnt)" value={`${errRate.toFixed(1)}%`} sub={`${nf(s.err60)} request`} warn={errRate >= 5} />
          <Stat label="Latensi p50" value={`${s.p50} ms`} />
          <Stat label="Latensi p95" value={`${s.p95} ms`} sub={`p99 ${s.p99} ms`} warn={s.p95 > 2000} />
          <Stat label="Server hidup" value={dur(s.uptimeSec)} sub="statistik reset saat restart" />
        </div>
        <Card title="Trafik per menit" hint="60 menit terakhir; merah = error 5xx"
          aside={<span className="flex items-center gap-3 text-xs text-ink/50"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-moss/70" />Sukses</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-500" />Error</span></span>}>
          <div className="flex h-32 items-end gap-[2px]" role="img" aria-label={`Grafik request per menit, puncak ${max}`}>
            {s.minutes.map((m) => (
              <div key={m.t} className="group relative flex h-full flex-1 flex-col justify-end" title={`${hm(m.t)} · ${m.req} req · ${m.err} error · rata-rata ${m.avg} ms`}>
                <div className="w-full rounded-t-sm bg-rose-500" style={{ height: `${(m.err / max) * 100}%` }} />
                <div className="w-full bg-moss/60 transition-colors group-hover:bg-moss" style={{ height: `${((m.req - m.err) / max) * 100}%`, minHeight: m.req ? 2 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-ink/40"><span>60 mnt lalu</span><span>sekarang · puncak {max}/mnt</span></div>
        </Card>
      </section>

      {/* Monitoring API */}
      <Card title="Monitoring API" label="Monitoring API">
        {!s.routes.length ? <Empty>Belum ada request tercatat.</Empty> : (
          <div className="-mx-1 overflow-x-auto px-1"><table className="w-full text-sm">
            <thead><tr className="border-b border-ink/[0.08] text-left text-xs text-ink/50"><th className={th}>Endpoint</th><th className={`${th} text-right`}>Request</th><th className={`${th} text-right`}>Error</th><th className={`${th} text-right`}>Rata-rata</th><th className={`${th} text-right`}>p95</th><th className={`${th} text-right`}>Maks</th><th className={`${th} text-right`}>Terakhir</th></tr></thead>
            <tbody>{s.routes.map((r) => (
              <tr key={r.route} className="border-b border-ink/[0.05] last:border-0 hover:bg-ink/[0.02]">
                <td className="py-2.5 pr-2 font-mono text-xs">{r.route}</td><td className="text-right tabular-nums">{nf(r.n)}</td>
                <td className={`text-right tabular-nums ${r.err ? 'font-medium text-rose-500' : 'text-ink/35'}`}>{r.err}</td>
                <td className="text-right tabular-nums">{r.avg} ms</td><td className={`text-right tabular-nums ${r.p95 > 2000 ? 'text-amber-600' : ''}`}>{r.p95} ms</td><td className="text-right tabular-nums text-ink/55">{r.max} ms</td>
                <td className="text-right text-xs text-ink/55"><span className={`font-medium ${r.last >= 500 ? 'text-rose-500' : r.last >= 400 ? 'text-amber-600' : 'text-moss'}`}>{r.last}</span> · {hm(r.lastAt)}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        <h3 className="mb-3 mt-6 text-sm font-semibold">Operasi database hari ini</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['firestore', 'sheets'] as const).map((d) => { const x = s.db[d]; return (
            <div key={d} className="rounded-xl bg-ink/[0.04] p-4 text-sm">
              <p className="flex items-center gap-2 font-medium">{d === 'firestore' ? 'Firestore' : 'Google Sheets'}{f.active === d && <Pill tone="ok">aktif</Pill>}</p>
              <p className="mt-2 text-xs text-ink/65">{nf(x.ops)} panggilan · {nf(x.reads)} baca · {nf(x.writes)} tulis · {nf(x.deletes)} hapus</p>
              <p className="mt-0.5 text-xs text-ink/65">Rata-rata {x.avg} ms · <span className={x.errors ? 'font-medium text-rose-500' : ''}>{x.errors} gagal</span></p>
            </div>); })}
        </div>
      </Card>

      {/* Storage */}
      <Card title="Monitoring storage" label="Monitoring storage"
        aside={<button onClick={() => loadStor(true)} disabled={sl} className={`${ghost} !py-1.5`}><FiRefreshCw className={sl ? 'animate-spin' : ''} />Ukur ulang</button>}>
        {!st ? <p className="text-sm text-ink/50">Mengukur…</p> : (
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold">Firestore</h3>
              {st.firestore.skipped ? <p className="text-sm text-ink/55">{st.firestore.skipped}</p> : st.firestore.error ? <p className="text-sm text-rose-500">Gagal mengukur: {st.firestore.error}</p> : (
                <><Meter label="Perkiraan ukuran data" used={st.firestore.usedMB} limit={st.firestore.limitMB} unit=" MB" />
                  <table className="mt-4 w-full text-xs"><thead><tr className="text-left text-ink/50"><th className="py-1 font-medium">Koleksi</th><th className="py-1 text-right font-medium">Dokumen</th><th className="py-1 text-right font-medium">Rata-rata</th><th className="py-1 text-right font-medium">Perkiraan</th></tr></thead>
                    <tbody>{st.firestore.tables.map((t) => <tr key={t.name} className="border-t border-ink/[0.05]"><td className="py-1.5 font-mono">{t.name}</td><td className="text-right tabular-nums">{nf(t.docs)}</td><td className="text-right tabular-nums">{nf(t.avgBytes)} B</td><td className="text-right tabular-nums">{t.mb} MB</td></tr>)}</tbody></table></>
              )}
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold">Google Sheets</h3>
              {st.sheets.error ? <p className="text-sm text-ink/55">{st.sheets.error}</p> : (
                <><Meter label="Sel terpakai (perkiraan)" used={st.sheets.usedCells} limit={st.sheets.limitCells} />
                  <table className="mt-4 w-full text-xs"><thead><tr className="text-left text-ink/50"><th className="py-1 font-medium">Tab</th><th className="py-1 text-right font-medium">Baris</th><th className="py-1 text-right font-medium">Sel</th></tr></thead>
                    <tbody>{st.sheets.tables.map((t) => <tr key={t.name} className="border-t border-ink/[0.05]"><td className="py-1.5 font-mono">{t.name}</td><td className="text-right tabular-nums">{nf(t.rows)}</td><td className="text-right tabular-nums">{nf(t.cells)}</td></tr>)}</tbody></table></>
              )}
              <p className="mt-4 text-xs text-ink/55">Server: memori {st.server.rssMB} MB (heap {st.server.heapMB} MB) · diukur {hm(st.at)}</p>
            </div>
          </div>
        )}
        <p className="mt-5 text-xs text-ink/45">Ukuran Firestore = jumlah dokumen × rata-rata ukuran contoh 15 dokumen; selisih dengan angka resmi wajar. Pengukuran di-cache 5 menit agar hemat bacaan.</p>
      </Card>

      {/* Kejadian */}
      <Card title="Riwayat failover & sinkronisasi" label="Riwayat failover">
        {!f.events.length ? <Empty>Belum ada kejadian.</Empty> : (
          <ul className="relative space-y-3 border-l border-ink/10 pl-5 text-sm">{f.events.map((e, i) => {
            const bad = e.type === 'failover' || e.type === 'error'; const good = e.type === 'recover';
            return (
              <li key={i} className="relative">
                <span className={`absolute -left-[1.62rem] top-1.5 h-2 w-2 rounded-full ring-4 ring-card ${bad ? 'bg-rose-500' : good ? 'bg-moss' : 'bg-ink/30'}`} />
                <p className={bad ? 'text-rose-500' : good ? 'text-moss' : ''}>{e.text}</p><p className="font-mono text-xs text-ink/45">{hm(e.at)}</p>
              </li>);
          })}</ul>
        )}
      </Card>
    </div>
  );
}