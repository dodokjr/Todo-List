'use client';
import { useEffect, useState } from 'react';
import { FiCheck } from 'react-icons/fi';
import type { Mark } from '@/lib/badgelist';

// Semua <UserBadge> di halaman digabung jadi satu permintaan; hasil diingat 60 detik
const g = { cache: new Map<string, { m: Mark | null; t: number }>(), want: new Set<string>(), subs: new Set<() => void>(), timer: 0 };
async function flush() {
  const ids = [...g.want].slice(0, 100); ids.forEach((id) => g.want.delete(id));
  g.timer = g.want.size ? window.setTimeout(flush, 30) : 0;
  try {
    const r = await fetch(`/api/badges?ids=${ids.map(encodeURIComponent).join(',')}`);
    if (!r.ok) return;
    const d = await r.json();
    ids.forEach((id) => g.cache.set(id, { m: d[id] || null, t: Date.now() }));
    g.subs.forEach((f) => f());
  } catch {}
}
function ask(id: string) {
  const c = g.cache.get(id); if (c && Date.now() - c.t < 55000) return;
  g.want.add(id); if (!g.timer) g.timer = window.setTimeout(flush, 30);
}

export function MarkIcon({ mark }: { mark: Mark }) {
  return (
    <span role="img" aria-label={mark.label} title={mark.label} className="ml-1 inline-flex shrink-0 align-middle leading-none">
      {mark.type === 'verified'
        ? <span className="grid h-[1em] w-[1em] place-items-center rounded-full bg-sky-500 text-white"><FiCheck className="h-[0.7em] w-[0.7em]" strokeWidth={4} /></span>
        : <span className="text-[0.9em] font-normal not-italic">{mark.emoji}</span>}
    </span>
  );
}

// uid: ID pengguna, atau "me" untuk diri sendiri
export default function UserBadge({ uid }: { uid?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!uid) return;
    const f = () => tick((n) => n + 1); g.subs.add(f); ask(uid);
    const i = window.setInterval(() => ask(uid), 60000);
    return () => { g.subs.delete(f); clearInterval(i); };
  }, [uid]);
  const m = uid ? g.cache.get(uid)?.m : null;
  return m ? <MarkIcon mark={m} /> : null;
}
