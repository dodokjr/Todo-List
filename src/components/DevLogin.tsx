'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { FiAlertCircle, FiEye, FiEyeOff, FiLock, FiTerminal, FiUser } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import ThemeToggle from './ThemeToggle';

export default function DevLogin({ enabled }: { enabled: boolean }) {
  const r = useRouter();
  const [username, setU] = useState(''); const [password, setP] = useState(''); const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false); const [caps, setCaps] = useState(false); const [err, setErr] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr('');
    const res = await fetch('/api/dev/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.trim(), password }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) { setP(''); return setErr(d?.error || (res ? 'Username atau password salah.' : 'Koneksi bermasalah. Coba lagi.')); }
    toast.success('Masuk sebagai developer.'); r.push('/developer'); r.refresh();
  }
  const keys = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-moss/15 via-moss/[0.04] to-transparent dark:from-moss/25" />
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <form onSubmit={submit} className="a-sheet relative w-full max-w-sm space-y-5 rounded-3xl border border-ink/[0.08] bg-card p-7 shadow-2xl shadow-black/10 dark:border-white/[0.07] dark:shadow-black/50">
        <div className="flex items-center gap-3.5">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-moss to-moss/70 text-white shadow-lg shadow-moss/25"><FiTerminal size={21} /></span>
          <div><h1 className="text-lg font-semibold leading-tight">Masuk Developer</h1><p className="text-xs text-ink/55">Akun diatur lewat file .env</p></div>
        </div>

        {!enabled && <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm leading-relaxed text-amber-700 dark:text-amber-400">Belum aktif. Isi <code className="font-mono">DEV_USERNAME</code> dan <code className="font-mono">DEV_PASSWORD</code> di .env (di produksi juga <code className="font-mono">JWT_SECRET</code>), lalu jalankan ulang server.</p>}
        {err && <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400"><FiAlertCircle className="mt-0.5 shrink-0" />{err}</p>}

        <label className="block text-sm"><span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink/70"><FiUser size={14} />Username</span>
          <input className="inp" value={username} onChange={(e) => { setU(e.target.value); setErr(''); }} autoComplete="username" autoCapitalize="off" spellCheck={false} autoFocus required /></label>

        <label className="block text-sm"><span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink/70"><FiLock size={14} />Password</span>
          <span className="relative block">
            <input className="inp !pr-11" type={show ? 'text' : 'password'} value={password} onChange={(e) => { setP(e.target.value); setErr(''); }} onKeyUp={keys} onKeyDown={keys} autoComplete="current-password" required />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={show} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink/45 transition hover:bg-ink/5 hover:text-ink">{show ? <FiEyeOff /> : <FiEye />}</button>
          </span>
          {caps && <span className="mt-1.5 block text-xs text-amber-600 dark:text-amber-400">Caps Lock sedang aktif.</span>}
        </label>

        <button className="btn w-full" disabled={busy || !enabled || !username.trim() || !password}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </main>
  );
}