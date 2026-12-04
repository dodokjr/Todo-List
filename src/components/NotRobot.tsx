'use client';
// components/NotRobot.tsx (captcha kode)
import { useCallback, useEffect, useState } from 'react';
import { FiRefreshCw, FiShield } from 'react-icons/fi';

export default function NotRobot({ onChange }: { onChange: (value: string) => void }) {
  const [data, setData] = useState<{ token: string; image: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setData(null); setCode(''); setError(false); onChange('');
    try {
      const res = await fetch('/api/captcha', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      setError(true);
    }
  }, [onChange]);

  useEffect(() => {
    load();
  }, [load]);

  // ganti gambar otomatis sebelum kedaluwarsa di server (5 menit)
  useEffect(() => {
    if (!data) return;
    const id = setTimeout(load, 4.5 * 60 * 1000);
    return () => clearTimeout(id);
  }, [data, load]);

  return (
    <div className="space-y-2.5 rounded-xl border border-ink/10 bg-ink/5 p-3">
      <div className="flex items-center gap-2">
        <div className="grid h-16 flex-1 place-items-center overflow-hidden rounded-lg bg-slate-100">
          {data ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.image} alt="Gambar kode captcha" width={200} height={64} draggable={false} className="auth-in select-none" />
          ) : error ? (
            <span className="text-sm text-rose-500">Gagal memuat kode</span>
          ) : (
            <span className="h-6 w-6 rounded-full border-[3px] border-slate-300 border-t-slate-600 motion-safe:animate-spin" />
          )}
        </div>
        <button
          type="button"
          onClick={load}
          aria-label="Ganti kode"
          className="group grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink/60 transition hover:bg-ink/5 hover:text-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss"
        >
          <FiRefreshCw size={18} className="transition duration-500 group-hover:rotate-180" />
        </button>
      </div>
      <div className="group relative">
        <FiShield aria-hidden size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 group-focus-within:text-moss" />
        <input
          aria-label="Kode captcha"
          placeholder="Ketik kode di gambar"
          required
          maxLength={5}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(e) => {
            const next = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
            setCode(next);
            onChange(data && next.length === 5 ? `${data.token}:${next}` : '');
          }}
          className="w-full rounded-lg border border-ink/10 bg-transparent py-3 pl-11 pr-4 font-mono text-lg tracking-[0.3em] outline-none transition placeholder:font-sans placeholder:text-[15px] placeholder:tracking-normal placeholder:text-ink/40 focus:border-moss focus:ring-4 focus:ring-moss/15"
        />
      </div>
    </div>
  );
}