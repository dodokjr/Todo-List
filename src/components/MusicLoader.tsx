'use client';
import dynamic from 'next/dynamic';

// Pemutar dimuat sebagai chunk terpisah, hanya di browser. Kalau ada masalah di pemutar,
// halaman lain tetap jalan, dan modulnya tidak ikut masuk ke bundel server root layout.
const MusicPlayer = dynamic(() => import('./MusicPlayer'), { ssr: false });
export default function MusicLoader() { return <MusicPlayer />; }
