'use client';
import Link from 'next/link';
import { useState } from 'react';
import { FiAlertCircle, FiArrowRight, FiCheckCircle, FiMail } from 'react-icons/fi';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

// Aktivasi dilakukan lewat tombol (POST), bukan otomatis saat halaman dibuka,
// supaya pemindai tautan di aplikasi email tidak menghabiskan tautan sebelum pengguna mengkliknya.
export default function VerifyEmail({ token }: { token?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(token ? 'idle' : 'error');
  const [msg, setMsg] = useState(token ? '' : 'Tautan aktivasi tidak lengkap. Buka tautan dari email langsung, atau minta tautan baru dari Pengaturan.');
  const [email, setEmail] = useState('');

  async function activate() {
    setState('busy'); setMsg('');
    try {
      const res = await fetch('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
      const d: { error?: string; email?: string } = await res.json().catch(() => ({}));
      if (!res.ok) { setState('error'); return setMsg(d.error || 'Gagal mengaktifkan email. Coba lagi.'); }
      setEmail(d.email || ''); setState('done');
    } catch {
      setState('error'); setMsg('Tidak bisa terhubung ke server. Coba lagi.');
    }
  }

  return (
    <main className="relative grid min-h-screen place-items-center px-5 py-16">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md space-y-5 rounded-3xl border border-ink/10 bg-ink/[0.03] p-7 text-center shadow-xl shadow-moss/5 sm:p-9">
        <div className="flex justify-center"><Logo /></div>

        {state === 'done' ? (
          <>
            <FiCheckCircle className="mx-auto text-moss" size={44} />
            <h1 className="font-display text-3xl font-semibold tracking-tight">Email aktif</h1>
            <p className="break-all text-sm text-ink/65">Email akunmu sekarang <b>{email}</b>. Semua perangkat dikeluarkan, jadi masuk lagi dengan email baru.</p>
            <Link href="/login" className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-moss px-4 py-3.5 font-medium text-white shadow-lg shadow-moss/25 transition hover:brightness-110">
              Masuk <FiArrowRight className="transition group-hover:translate-x-1" />
            </Link>
          </>
        ) : state === 'error' ? (
          <>
            <FiAlertCircle className="mx-auto text-rose-500" size={44} />
            <h1 className="font-display text-3xl font-semibold tracking-tight">Aktivasi gagal</h1>
            <p role="alert" className="text-sm text-rose-500">{msg}</p>
            <Link href="/dashboard/pengaturan" className="inline-block text-sm text-ink/70 underline-offset-4 hover:text-ink hover:underline">Ke Pengaturan</Link>
          </>
        ) : (
          <>
            <FiMail className="mx-auto text-moss" size={44} />
            <h1 className="font-display text-3xl font-semibold tracking-tight">Aktifkan email baru</h1>
            <p className="text-sm text-ink/65">Klik tombol di bawah untuk memastikan alamat email ini milikmu dan memakainya untuk akun TodoFlow.</p>
            <button
              onClick={activate}
              disabled={state === 'busy'}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-moss px-4 py-3.5 font-medium text-white shadow-lg shadow-moss/25 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
            >
              {state === 'busy' ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Memproses...</> : 'Aktifkan email'}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
