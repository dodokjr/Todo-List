'use client';
import { useEffect } from 'react';
export const INBOX_EVENT = 'tf-inbox'; // pesan SSE pribadi: "dm+{json}", "dmx+{json}", "contacts+{json}", "seen+{json}", "alert+{json}"
// Menjaga koneksi SSE tetap terbuka selama aplikasi dibuka, supaya kamu terlihat online oleh teman.
// Koneksi yang sama membawa kotak masuk pribadi (chat, permintaan teman, alert) yang diteruskan sebagai event window.
// EventSource menyambung ulang otomatis bila koneksi putus.
export default function PresenceBeacon() {
  useEffect(() => {
    const es = new EventSource('/api/presence');
    es.onmessage = (e) => { if (e.data !== 'ready' && e.data !== 'ping') window.dispatchEvent(new CustomEvent(INBOX_EVENT, { detail: e.data })); };
    return () => es.close();
  }, []);
  return null;
}
