'use client';
import { useEffect, useState } from 'react';
import { FiEye } from 'react-icons/fi';

type V = { views: number; visitors: number; today: number };
const fmt = (n: number) => n.toLocaleString('id-ID');

// Menghitung satu tampilan per sesi tab, lalu menampilkan angkanya. Tersembunyi bila penghitung tidak tersedia.
export default function ViewCounter() {
  const [v, setV] = useState<V | null>(null);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem('tf-viewed') === '1'; } catch { /* penyimpanan diblokir: hitung tiap muat */ }
    fetch('/api/views', { method: seen ? 'GET' : 'POST', cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => { if (d?.views) setV(d.views); })
      .catch(() => {});
    try { sessionStorage.setItem('tf-viewed', '1'); } catch { /* abaikan */ }
  }, []);

  if (!v) return null;
  return (
    <p className="mt-2 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink/55" aria-label="Statistik kunjungan">
      <span className="inline-flex items-center gap-1.5"><FiEye aria-hidden /><b className="font-semibold tabular-nums text-ink/75">{fmt(v.views)}</b> kali dilihat</span>
      <span aria-hidden>·</span>
      <span><b className="font-semibold tabular-nums text-ink/75">{fmt(v.visitors)}</b> pengunjung</span>
      <span aria-hidden>·</span>
      <span><b className="font-semibold tabular-nums text-ink/75">{fmt(v.today)}</b> hari ini</span>
    </p>
  );
}
