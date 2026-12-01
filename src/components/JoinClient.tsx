'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

// Bergabung otomatis lewat tautan undangan: grup publik langsung masuk, grup privat mengirim permintaan ke admin
export default function JoinClient({ code }: { code: string }) {
  const r = useRouter();
  const [msg, setMsg] = useState('Menggabungkanmu ke tim…');
  const [bad, setBad] = useState(false);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; ran.current = true;
    (async () => {
      try {
        const x = await fetch('/api/workspaces', { method: 'POST', body: JSON.stringify({ code }) });
        const d = await x.json().catch(() => ({}));
        if (x.status === 202) { setMsg(`Permintaan bergabung ke “${d.name}” terkirim. Kamu masuk setelah admin menyetujui.`); setTimeout(() => { r.push('/dashboard'); r.refresh(); }, 1800); return; }
        if (!x.ok) { setBad(true); setMsg(d.error || 'Gagal bergabung.'); return; }
        r.push(`/dashboard/${d.id}`); r.refresh();
      } catch { setBad(true); setMsg('Koneksi bermasalah. Muat ulang halaman untuk mencoba lagi.'); }
    })();
  }, [code, r]);
  return <p role="status" className={`rounded-xl px-3.5 py-3 text-sm ${bad ? 'bg-rose-500/10 text-rose-500' : 'bg-moss/10 text-moss'}`}>{msg}</p>;
}
