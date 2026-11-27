'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { FiTerminal, FiLock, FiUser } from 'react-icons/fi';
import { toast } from '@/lib/toast';

export default function DevLogin({ enabled }: { enabled: boolean }) {
  const r = useRouter();
  const [username, setU] = useState(''); const [password, setP] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    const res = await fetch('/api/dev/login', { method: 'POST', body: JSON.stringify({ username, password }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return toast.error(d?.error || 'Gagal masuk. Coba lagi.');
    toast.success('Masuk sebagai developer.'); r.push('/developer'); r.refresh();
  }
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="a-sheet w-full max-w-sm space-y-4 rounded-2xl border border-ink/10 bg-card p-6 shadow-xl shadow-black/10">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-moss/15 text-moss"><FiTerminal size={20} /></span>
          <div><h1 className="text-lg font-semibold leading-tight">Masuk Developer</h1><p className="text-xs text-ink/55">Akun diatur lewat file .env</p></div>
        </div>
        {!enabled && <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">Belum aktif. Isi <code>DEV_USERNAME</code> dan <code>DEV_PASSWORD</code> di .env (di produksi juga <code>JWT_SECRET</code>), lalu jalankan ulang server.</p>}
        <label className="block text-sm"><span className="mb-1 flex items-center gap-1.5 text-ink/70"><FiUser size={14} />Username</span>
          <input className="inp" value={username} onChange={(e) => setU(e.target.value)} autoComplete="username" autoFocus required /></label>
        <label className="block text-sm"><span className="mb-1 flex items-center gap-1.5 text-ink/70"><FiLock size={14} />Password</span>
          <input className="inp" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required /></label>
        <button className="btn w-full" disabled={busy || !enabled}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </main>
  );
}
