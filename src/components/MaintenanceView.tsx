'use client';
import { useEffect, useState } from 'react';
import { FiTool, FiRefreshCw, FiClock } from 'react-icons/fi';
import { LogoMark } from './Logo';

// Tampil di semua halaman pengguna saat maintenance aktif. Memeriksa status tiap 15 detik dan
// otomatis kembali ke aplikasi begitu maintenance dimatikan.
export default function MaintenanceView({ message, eta }: { message: string; eta: string }) {
  const [info, setInfo] = useState({ message, eta });
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    try {
      const d = await (await fetch('/api/maintenance', { cache: 'no-store' })).json();
      if (d && d.on === false) { window.location.href = '/'; return; }
      if (d && d.on) setInfo({ message: d.message || '', eta: d.eta || '' });
    } catch { /* tetap di halaman ini */ }
    setBusy(false);
  }
  useEffect(() => { const t = setInterval(check, 15000); return () => clearInterval(t); }, []);

  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="w-full max-w-md text-center">
        <LogoMark className="mx-auto h-12 w-12" />
        <span className="mx-auto mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-amber-500/15 text-3xl text-amber-600 dark:text-amber-400"><FiTool aria-hidden /></span>
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">Sedang pemeliharaan</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink/65">
          {info.message || 'TodoFlow sedang kami perbarui supaya lebih baik. Data kamu aman, dan aplikasi akan kembali sebentar lagi.'}
        </p>
        {info.eta && (
          <p className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl bg-ink/5 px-3.5 py-2 text-sm text-ink/70"><FiClock aria-hidden /> Perkiraan selesai: <b className="font-semibold">{info.eta}</b></p>
        )}
        <div className="mt-8">
          <button onClick={check} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink/10 bg-card px-4 py-2.5 text-sm font-medium transition hover:bg-ink/5 active:scale-[0.98] disabled:opacity-60">
            <FiRefreshCw className={busy ? 'animate-spin' : ''} aria-hidden /> Cek lagi
          </button>
          <p className="mt-3 text-xs text-ink/45">Halaman ini memeriksa otomatis tiap 15 detik.</p>
        </div>
      </div>
    </main>
  );
}
