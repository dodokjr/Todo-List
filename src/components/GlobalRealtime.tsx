'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import PresenceBeacon from './PresenceBeacon';
import NotifyCenter from './NotifyCenter';
import ChatPill from './ChatPill';
import { watchSession } from '@/lib/logout';

const AUTH_PAGE = /^\/(login|register|forgot-password|reset-password)(\/|$)/;

// Dipasang di root layout, jadi aktif di SEMUA halaman (landing, panduan, dashboard, dll) selama sudah login:
//  - PresenceBeacon: koneksi SSE terbuka = status online di mata teman & anggota tim
//  - NotifyCenter: alert chat real-time (nama pengirim + isi pesan), suara, notifikasi sistem, angka di judul tab
//  - ChatPill: penanda pesan belum dibaca yang tetap menempel di semua halaman sampai percakapannya dibuka
// Layout root tidak dirender ulang saat pindah halaman, jadi status login dicek ulang ke /api/me
// ketika belum login (mis. baru selesai login) atau saat berada di halaman login/daftar (mis. baru logout).
export default function GlobalRealtime({ initialUid }: { initialUid: string | null }) {
  const pathname = usePathname();
  const [uid, setUid] = useState<string | null>(initialUid);

  useEffect(() => { setUid(initialUid); }, [initialUid]); // router.refresh() memberi nilai terbaru dari server

  useEffect(() => {
    if (pathname.startsWith('/developer')) return; // area developer punya sesi sendiri
    if (uid && !AUTH_PAGE.test(pathname)) return;  // sudah login dan bukan halaman auth: tidak perlu cek
    let off = false;
    fetch('/api/me', { cache: 'no-store' }).then((r) => r.json()).then((d) => { if (!off) setUid(d?.uid || null); }).catch(() => {});
    return () => { off = true; };
  }, [pathname, uid]);

  // keluar otomatis bila akun ini logout dari tab atau perangkat lain
  useEffect(() => (uid ? watchSession() : undefined), [uid]);

  if (!uid || pathname.startsWith('/developer')) return null;
  return (<><PresenceBeacon /><NotifyCenter uid={uid} /><ChatPill uid={uid} /></>);
}
