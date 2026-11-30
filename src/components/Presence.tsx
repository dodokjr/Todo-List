'use client';
import { useEffect, useState } from 'react';
import { ago } from '@/lib/ago';
import { everyVisible } from '@/lib/visible';

// Memicu render ulang berkala supaya teks "x menit lalu" ikut berubah
export function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => everyVisible(() => set((n) => n + 1), ms), [ms]);
}

// Titik status: hijau = online, abu-abu = offline
export function Dot({ online, className = '' }: { online?: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label={online ? 'Online' : 'Offline'}
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-card transition-colors duration-300 ${online ? 'bg-emerald-500' : 'bg-ink/25'} ${className}`}
    />
  );
}

export function statusText(online?: boolean, lastSeen?: string) {
  if (online) return 'Online';
  return lastSeen ? `Terakhir online ${ago(lastSeen)}` : 'Belum pernah online';
}

export function Status({ online, lastSeen, className = '' }: { online?: boolean; lastSeen?: string; className?: string }) {
  useTick();
  return <span className={`${online ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink/45'} ${className}`}>{statusText(online, lastSeen)}</span>;
}
