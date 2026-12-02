'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { FiRefreshCw, FiDatabase, FiAlertTriangle } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';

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
const box = 'rounded-xl border border-ink/10 bg-card p-4';
const nf = (n: number) => n.toLocaleString('id-ID');
const dur = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m` : s >= 60 ? `${Math.floor(s / 60)} m ${s % 60} d` : `${s} d`);
const hm = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function Bar({ label, used, limit, unit = '' }: { label: string; used: number; limit: number; unit?: string }) {
  const p = limit ? Math.min(100, (used / limit) * 100) : 0; const c = p >= 90 ? 'bg-rose-500' : p >= 70 ? 'bg-amber-500' : 'bg-moss';
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-ink/65">{label}</span><span className="font-mono">{nf(used)}{unit} / {nf(limit)}{unit} · {p.toFixed(p < 10 ? 1 : 0)}%</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className={`h-full ${c} transition-all`} style={{ width: `${p}%` }} /></div>
    </div>
  );
}
const Stat = ({ k, v, sub, warn }: { k: string; v: ReactNode; sub?: string; warn?: boolean }) => (
  <div className={box}><p className="text-xs text-ink/55">{k}</p><p className={`mt-1 font-display text-2xl font-semibold ${warn ? 'text-rose-500' : ''}`}>{v}</p>{sub && <p className="mt-0.5 text-[11px] text-ink/45">{sub}</p>}</div>
);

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
  if (!s) return <p className="py-20 text-center text-sm text-ink/50">Memuat data…</p>;
  const f = s.failover; const fs = s.db.firestore; const max = Math.max(1, ...s.minutes.map((m) => m.req)); const errRate = s.req60 ? (s.err60 / s.req60) * 100 : 0;
  const onSheets = f.active === 'sheets'; const left = f.until > s.now && f.until < Number.MAX_SAFE_INTEGER ? Math.ceil((f.until - s.now) / 1000) : 0;
  const MODES: [Snap['failover']['mode'], string, string][] = [['auto', 'Otomatis', 'Firestore, pindah ke Sheets saat limit'], ['firestore', 'Paksa Firestore', 'Tidak pernah pindah'], ['sheets', 'Paksa Sheets', 'Untuk uji / pemeliharaan']];

  return (
    <div className="space-y-6">
      {/* Status database & failover */}
      <section className={`${box} ${onSheets ? 'border-amber-500/50 bg-amber-500/5' : ''}`} aria-label="Status database">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${onSheets ? 'bg-amber-500/20 text-amber-600' : 'bg-moss/15 text-moss'}`}><FiDatabase /></span>
          <div className="mr-auto">
            <p className="text-xs text-ink/55">Database aktif</p>
            <p className="font-display text-xl font-semibold">{onSheets ? 'Google Sheets' : s.config.driver === 'sheets' ? 'Google Sheets' : 'Firestore'}{onSheets && <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 align-middle text-xs font-medium text-amber-700 dark:text-amber-300">failover</span>}</p>
          </div>
          {onSheets && f.mode === 'auto' && <p className="text-sm text-ink/65">{f.recovering ? 'Menguji pemulihan Firestore…' : left ? `Tes Firestore lagi dalam ${dur(left)}` : 'Tes Firestore pada permintaan berikutnya'}</p>}
        </div>
        {!s.config.failoverOn || !s.config.sheetsReady ? (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-ink/5 p-3 text-sm text-ink/65"><FiAlertTriangle className="mt-0.5 shrink-0" />Failover otomatis nonaktif. Butuh DB_DRIVER=firestore, GOOGLE_SHEET_ID, GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, dan DB_FALLBACK tidak "off".</p>
        ) : (
          <>
            <div className="mt-4 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Mode database">
              {MODES.map(([id, t, sub]) => (
                <button key={id} role="radio" aria-checked={f.mode === id} disabled={!!busy || f.mode === id} onClick={() => act('mode', { mode: id }, id === 'sheets' ? 'Paksa semua permintaan ke Google Sheets? Pastikan Sheets sudah disinkronkan.' : undefined)} className={`rounded-lg border p-3 text-left text-sm transition ${f.mode === id ? 'border-moss bg-moss/10' : 'border-ink/15 hover:bg-ink/5'}`}>
                  <span className="block font-medium">{t}</span><span className="text-xs text-ink/55">{sub}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button className="btn flex items-center gap-2" disabled={!!busy || onSheets} onClick={() => act('sync-to-sheets', {}, 'Salin semua data Firestore ke Google Sheets? Memakai bacaan Firestore sebanyak jumlah dokumen.')}><FiRefreshCw className={busy === 'sync-to-sheets' ? 'animate-spin' : ''} />Sinkron Firestore → Sheets</button>
              <button className="rounded-lg border border-ink/20 px-4 py-2 text-sm hover:bg-ink/5 disabled:opacity-50" disabled={!!busy} onClick={() => act('sync-to-firestore', {}, 'Salin data dari Google Sheets ke Firestore (menimpa dokumen dengan ID yang sama)?')}>{busy === 'sync-to-firestore' ? 'Menyalin…' : 'Sinkron Sheets → Firestore'}</button>
              <p className="text-xs text-ink/50">Sinkron terakhir: {f.lastSync || 'belum pernah — jalankan sebelum membutuhkan failover'}</p>
            </div>
            {!f.lastSync && <p className="mt-2 text-xs text-amber-600">Tab database di Sheets masih kosong sampai disinkronkan; tanpa itu, pengguna tidak bisa masuk saat failover.</p>}
            {f.dirty && <p className="mt-2 text-xs text-amber-600">Ada data yang ditulis ke Sheets dan belum disalin ke Firestore (akan disalin otomatis saat Firestore pulih).</p>}
            {f.lastError && <p className="mt-2 break-words font-mono text-[11px] text-ink/45">Error terakhir: {f.lastError}</p>}
          </>
        )}
      </section>

      {/* Kuota */}
      <section className={box} aria-label="Kuota Firestore">
        <h3 className="mb-1 font-semibold">Kuota Firestore hari ini <span className="text-xs font-normal text-ink/50">(perkiraan dari instance ini; reset tengah malam waktu Pasifik)</span></h3>
        <div className="mt-3 grid gap-4 md:grid-cols-3"><Bar label="Baca dokumen" used={fs.reads} limit={s.quota.reads} /><Bar label="Tulis dokumen" used={fs.writes} limit={s.quota.writes} /><Bar label="Hapus dokumen" used={fs.deletes} limit={s.quota.deletes} /></div>
        <p className="mt-3 text-[11px] text-ink/45">Batas bawaan paket gratis Spark; ubah lewat FIRESTORE_READ_QUOTA / FIRESTORE_WRITE_QUOTA / FIRESTORE_DELETE_QUOTA. Angka resmi ada di Firebase Console → Usage.</p>
      </section>

      {/* Trafik */}
      <section aria-label="Trafik">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat k="Request 60 menit" v={nf(s.req60)} sub={`${nf(s.total)} sejak server hidup`} />
          <Stat k="Error 5xx (60 mnt)" v={`${errRate.toFixed(1)}%`} sub={`${nf(s.err60)} request`} warn={errRate >= 5} />
          <Stat k="Latensi p50" v={`${s.p50} ms`} />
          <Stat k="Latensi p95" v={`${s.p95} ms`} sub={`p99 ${s.p99} ms`} warn={s.p95 > 2000} />
          <Stat k="Server hidup" v={dur(s.uptimeSec)} sub="statistik reset saat restart" />
        </div>
        <div className={`${box} mt-3`}>
          <h3 className="mb-3 font-semibold">Trafik per menit <span className="text-xs font-normal text-ink/50">(60 menit terakhir; merah = error 5xx)</span></h3>
          <div className="flex h-32 items-end gap-[2px]" role="img" aria-label={`Grafik request per menit, puncak ${max}`}>
            {s.minutes.map((m) => (
              <div key={m.t} className="group relative flex h-full flex-1 flex-col justify-end" title={`${hm(m.t)} · ${m.req} req · ${m.err} error · rata-rata ${m.avg} ms`}>
                <div className="w-full rounded-t-sm bg-rose-500" style={{ height: `${(m.err / max) * 100}%` }} />
                <div className="w-full bg-moss/70 group-hover:bg-moss" style={{ height: `${((m.req - m.err) / max) * 100}%`, minHeight: m.req ? 2 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-ink/40"><span>60 mnt lalu</span><span>sekarang · puncak {max}/mnt</span></div>
        </div>
      </section>

      {/* Monitoring API */}
      <section className={box} aria-label="Monitoring API">
        <h3 className="mb-3 font-semibold">Monitoring API</h3>
        {!s.routes.length ? <p className="text-sm text-ink/50">Belum ada request tercatat.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-ink/10 text-left text-xs text-ink/55"><th className="p-2">Endpoint</th><th className="p-2 text-right">Request</th><th className="p-2 text-right">Error</th><th className="p-2 text-right">Rata-rata</th><th className="p-2 text-right">p95</th><th className="p-2 text-right">Maks</th><th className="p-2 text-right">Terakhir</th></tr></thead>
            <tbody>{s.routes.map((r) => (
              <tr key={r.route} className="border-b border-ink/5">
                <td className="p-2 font-mono text-xs">{r.route}</td><td className="p-2 text-right">{nf(r.n)}</td>
                <td className={`p-2 text-right ${r.err ? 'font-medium text-rose-500' : 'text-ink/40'}`}>{r.err}</td>
                <td className="p-2 text-right">{r.avg} ms</td><td className={`p-2 text-right ${r.p95 > 2000 ? 'text-amber-600' : ''}`}>{r.p95} ms</td><td className="p-2 text-right text-ink/55">{r.max} ms</td>
                <td className="p-2 text-right text-xs text-ink/55"><span className={r.last >= 500 ? 'text-rose-500' : r.last >= 400 ? 'text-amber-600' : ''}>{r.last}</span> · {hm(r.lastAt)}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        <h4 className="mb-2 mt-5 text-sm font-semibold">Operasi database hari ini</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['firestore', 'sheets'] as const).map((d) => { const x = s.db[d]; return (
            <div key={d} className="rounded-lg bg-ink/5 p-3 text-sm"><p className="font-medium">{d === 'firestore' ? 'Firestore' : 'Google Sheets'}{f.active === d && <span className="ml-2 rounded-full bg-moss/20 px-1.5 text-[11px] text-moss">aktif</span>}</p>
              <p className="mt-1 text-xs text-ink/65">{nf(x.ops)} panggilan · {nf(x.reads)} baca · {nf(x.writes)} tulis · {nf(x.deletes)} hapus</p>
              <p className="text-xs text-ink/65">Rata-rata {x.avg} ms · <span className={x.errors ? 'font-medium text-rose-500' : ''}>{x.errors} gagal</span></p></div>); })}
        </div>
      </section>

      {/* Storage */}
      <section className={box} aria-label="Monitoring storage">
        <div className="mb-3 flex items-center gap-3"><h3 className="mr-auto font-semibold">Monitoring storage</h3>
          <button onClick={() => loadStor(true)} disabled={sl} className="flex items-center gap-2 rounded-lg border border-ink/15 px-3 py-1.5 text-sm hover:bg-ink/5 disabled:opacity-50"><FiRefreshCw className={sl ? 'animate-spin' : ''} />Ukur ulang</button></div>
        {!st ? <p className="text-sm text-ink/50">Mengukur…</p> : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-semibold">Firestore</h4>
              {st.firestore.skipped ? <p className="text-sm text-ink/55">{st.firestore.skipped}</p> : st.firestore.error ? <p className="text-sm text-rose-500">Gagal mengukur: {st.firestore.error}</p> : (
                <><Bar label="Perkiraan ukuran data" used={st.firestore.usedMB} limit={st.firestore.limitMB} unit=" MB" />
                  <table className="mt-3 w-full text-xs"><thead><tr className="text-left text-ink/55"><th className="py-1">Koleksi</th><th className="py-1 text-right">Dokumen</th><th className="py-1 text-right">Rata-rata</th><th className="py-1 text-right">Perkiraan</th></tr></thead>
                    <tbody>{st.firestore.tables.map((t) => <tr key={t.name} className="border-t border-ink/5"><td className="py-1 font-mono">{t.name}</td><td className="py-1 text-right">{nf(t.docs)}</td><td className="py-1 text-right">{nf(t.avgBytes)} B</td><td className="py-1 text-right">{t.mb} MB</td></tr>)}</tbody></table></>
              )}
            </div>
            <div>
              <h4 className="mb-2 text-sm font-semibold">Google Sheets</h4>
              {st.sheets.error ? <p className="text-sm text-ink/55">{st.sheets.error}</p> : (
                <><Bar label="Sel terpakai (perkiraan)" used={st.sheets.usedCells} limit={st.sheets.limitCells} />
                  <table className="mt-3 w-full text-xs"><thead><tr className="text-left text-ink/55"><th className="py-1">Tab</th><th className="py-1 text-right">Baris</th><th className="py-1 text-right">Sel</th></tr></thead>
                    <tbody>{st.sheets.tables.map((t) => <tr key={t.name} className="border-t border-ink/5"><td className="py-1 font-mono">{t.name}</td><td className="py-1 text-right">{nf(t.rows)}</td><td className="py-1 text-right">{nf(t.cells)}</td></tr>)}</tbody></table></>
              )}
              <p className="mt-4 text-xs text-ink/55">Server: memori {st.server.rssMB} MB (heap {st.server.heapMB} MB) · diukur {hm(st.at)}</p>
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] text-ink/45">Ukuran Firestore = jumlah dokumen × rata-rata ukuran contoh 15 dokumen; selisih dengan angka resmi wajar. Pengukuran di-cache 5 menit agar hemat bacaan.</p>
      </section>

      {/* Kejadian */}
      <section className={box} aria-label="Riwayat failover">
        <h3 className="mb-3 font-semibold">Riwayat failover & sinkronisasi</h3>
        {!f.events.length ? <p className="text-sm text-ink/50">Belum ada kejadian.</p> : (
          <ul className="space-y-1.5 text-sm">{f.events.map((e, i) => (
            <li key={i} className="flex gap-3"><span className="shrink-0 font-mono text-xs text-ink/45">{hm(e.at)}</span><span className={e.type === 'failover' || e.type === 'error' ? 'text-rose-500' : e.type === 'recover' ? 'text-moss' : ''}>{e.text}</span></li>))}</ul>
        )}
      </section>
    </div>
  );
}
