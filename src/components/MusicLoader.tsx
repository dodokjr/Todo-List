'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';

// Pemutar dimuat sebagai chunk terpisah, hanya di browser. Kalau ada masalah di pemutar,
// halaman lain tetap jalan, dan modulnya tidak ikut masuk ke bundel server root layout.
const MusicPlayer = dynamic(() => import('./MusicPlayer'), { ssr: false });

const AUTH_PAGE = /^\/(login|register|forgot-password|reset-password)(\/|$)/;

// Pemutar musik hanya muncul untuk pengguna yang sudah login (beranda, panduan, dashboard, dll).
// Layout root tidak dirender ulang saat pindah halaman, jadi status login dicek ulang ke /api/me
// ketika belum login (mis. baru selesai login) atau saat berada di halaman login/daftar (mis. baru logout).
// Saat logout pemutar dilepas dari halaman, sehingga lagu otomatis berhenti.
export default function MusicLoader({ initialUid }: { initialUid: string | null }) {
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

  if (!uid || pathname.startsWith('/developer')) return null;
  return <MusicPlayer />;
}
