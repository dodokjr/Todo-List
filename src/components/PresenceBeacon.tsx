'use client';
import { useEffect } from 'react';
export const INBOX_EVENT = 'tf-inbox'; // pesan SSE pribadi: "dm+{json}", "dmx+{json}", "contacts+{json}", "seen+{json}", "alert+{json}", "task+{json}", "group+{json}"
export const RESYNC_EVENT = 'tf-resync'; // koneksi pulih / tab kembali dilihat: komponen chat memuat ulang agar tidak ada pesan yang terlewat
// Menjaga koneksi SSE tetap terbuka selama aplikasi dibuka, supaya kamu terlihat online oleh teman.
// Koneksi yang sama membawa kotak masuk pribadi (chat, permintaan teman, tugas, alert) yang diteruskan sebagai event window.
// EventSource menyambung ulang otomatis bila koneksi putus, tetapi pesan yang dikirim selama terputus tidak diulang oleh server,
// jadi setiap kali tersambung lagi (atau tab bangun dari latar belakang) kita minta komponen chat memuat ulang datanya.
export default function PresenceBeacon() {
  useEffect(() => {
    let es: EventSource | null = null; let opened = false; let hiddenAt = 0; let retry: any;
    const resync = () => window.dispatchEvent(new Event(RESYNC_EVENT));
    const open = () => {
      es = new EventSource('/api/presence');
      es.onmessage = (e) => {
        if (e.data === 'ready') { if (opened) resync(); opened = true; return; } // 'ready' kedua dst = baru tersambung ulang
        if (e.data !== 'ping') window.dispatchEvent(new CustomEvent(INBOX_EVENT, { detail: e.data }));
      };
      // Bila server menutup koneksi permanen (readyState CLOSED, mis. sesi kedaluwarsa sebentar), coba lagi sendiri
      es.onerror = () => { if (es && es.readyState === EventSource.CLOSED) { es.close(); clearTimeout(retry); retry = setTimeout(open, 5000); } };
    };
    open();
    const onVis = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 15000) resync(); // lama di latar belakang: browser mungkin menunda koneksi
      hiddenAt = 0;
    };
    const onOnline = () => { if (es && es.readyState === EventSource.CLOSED) { es.close(); open(); } resync(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('online', onOnline);
    return () => { clearTimeout(retry); es?.close(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onOnline); };
  }, []);
  return null;
}
