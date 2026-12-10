'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiTool, FiPower } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { Pill, ghost, surface } from './DevUi';

// Kartu kontrol mode maintenance di tab Sistem. Saat aktif, semua halaman & API pengguna menampilkan
// halaman pemeliharaan (503). Dashboard developer, login developer, /api/dev dan cron tetap jalan.
type St = { on: boolean; message: string; eta: string; since: string; forced?: boolean };
export default function DevMaintenance() {
  const [s, setS] = useState<St | null>(null); const [msg, setMsg] = useState(''); const [eta, setEta] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dev/maintenance', { cache: 'no-store' });
      if (r.status === 403) { window.location.href = '/developer/login'; return; }
      const d: St = await r.json(); setS(d); if (d.on) { setMsg(d.message); setEta(d.eta); }
    } catch { /* coba lagi saat dibuka ulang */ }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggle(on: boolean) {
    if (on && !confirm('Aktifkan maintenance? Semua pengguna akan melihat halaman pemeliharaan sampai dimatikan.')) return;
    setBusy(true);
    try {
      const r = await fetch('/api/dev/maintenance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on, message: msg, eta }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { setS(d); if (!on) { setMsg(''); setEta(''); } toast.success(on ? 'Maintenance aktif.' : d.forced ? 'Dihapus dari database, tapi MAINTENANCE_MODE=1 di .env masih memaksa aktif.' : 'Maintenance dimatikan.'); }
      else toast.error(d.error || 'Gagal.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy(false);
  }
  const on = !!s?.on;
  return (
    <section className={`${surface} p-5 ${on ? '!border-amber-500/40 bg-gradient-to-br from-amber-500/[0.07] to-transparent' : ''}`} aria-label="Mode maintenance">
      <div className="flex flex-wrap items-center gap-4">
        <span className={`grid h-12 w-12 place-items-center rounded-2xl text-xl ${on ? 'bg-amber-500/20 text-amber-600' : 'bg-ink/5 text-ink/60'}`}><FiTool /></span>
        <div className="mr-auto">
          <p className="text-[13px] text-ink/55">Mode maintenance</p>
          <p className="flex items-center gap-2 font-display text-xl font-semibold">{!s ? 'Memuat…' : on ? 'Aktif' : 'Nonaktif'}{on && <Pill tone="warn">pengguna terkunci</Pill>}{s?.forced && <Pill tone="bad">dipaksa .env</Pill>}</p>
        </div>
        <button disabled={!s || busy} onClick={() => toggle(!on)} className={`${ghost} ${on ? '' : '!border-amber-500/30 !text-amber-700 dark:!text-amber-400'}`}><FiPower />{on ? 'Matikan maintenance' : 'Aktifkan maintenance'}</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <label className="block text-[13px] font-medium text-ink/70">Pesan untuk pengguna (opsional)
          <input value={msg} onChange={(e) => setMsg(e.target.value.slice(0, 300))} placeholder="Kami sedang meningkatkan server." className="mt-1.5 w-full rounded-xl border border-ink/10 bg-card px-3 py-2 text-sm font-normal" />
        </label>
        <label className="block text-[13px] font-medium text-ink/70">Perkiraan selesai (opsional)
          <input value={eta} onChange={(e) => setEta(e.target.value.slice(0, 60))} placeholder="mis. 14.30 WIB" className="mt-1.5 w-full rounded-xl border border-ink/10 bg-card px-3 py-2 text-sm font-normal" />
        </label>
      </div>
      <p className="mt-3 text-xs text-ink/50">Tetap bisa diakses saat maintenance: dashboard developer (termasuk Terminal), login developer, dan cron. Perubahan sampai ke semua pengguna dalam ±20 detik. Darurat saat database mati: set <code>MAINTENANCE_MODE=1</code> di .env.</p>
    </section>
  );
}
