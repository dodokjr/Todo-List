'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiRotateCcw, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';

type Item = { id: string; title: string; status: string; due: string; deletedBy: string; deletedAt: string; left: number };

export default function Trash({ wid, nameOf, onRestored, onClose }: { wid: string; nameOf: (u: string) => string; onRestored: () => void; onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [canPurge, setCanPurge] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const url = `/api/workspaces/${wid}/trash`;
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const x = await fetch(url, { cache: 'no-store' }); if (!x.ok) throw 0;
      const d = await x.json(); setItems(d.items); setCanPurge(d.canPurge);
    } catch { setFailed(true); }
  }, [url]);
  useEffect(() => { load(); close.current?.focus(); }, [load]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h); }, [onClose]);

  const act = async (method: 'POST' | 'DELETE', body: object, done: string) => {
    setBusy(true);
    try {
      const x = await fetch(url, { method, body: JSON.stringify(body) });
      if (x.ok) { toast.success(done); if (method === 'POST') onRestored(); } else toast.error((await x.json().catch(() => ({}))).error || 'Gagal. Coba lagi.');
    } catch { toast.error('Koneksi bermasalah.'); }
    await load(); setBusy(false);
  };

  return createPortal(
    <div className="a-fade fixed inset-0 z-[55] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="trash-title" onClick={(e) => e.stopPropagation()} className="a-rise flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl border border-ink/10 bg-card pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 id="trash-title" className="text-lg font-semibold">Tempat Sampah</h2>
            <p className="text-sm text-ink/55">Tugas yang dihapus disimpan 30 hari, lalu hilang permanen.</p>
          </div>
          <button ref={close} onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink/60 hover:bg-ink/10 hover:text-ink"><FiX /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {failed ? (
            <p role="alert" className="py-8 text-center text-sm text-ink/60">Isi Tempat Sampah gagal dimuat. <button onClick={load} className="font-medium text-moss underline">Muat ulang</button></p>
          ) : !items ? (
            <p className="py-8 text-center text-sm text-ink/50">Memuat...</p>
          ) : !items.length ? (
            <p className="py-8 text-center text-sm text-ink/60">Tempat Sampah kosong.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {items.map((x) => (
                <li key={x.id} className="flex items-center gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">{x.title}</p>
                    <p className="text-xs text-ink/50">Dihapus oleh {nameOf(x.deletedBy).replace(/^Kamu$/, 'kamu')}, {ago(x.deletedAt)}. <span className={x.left <= 3 ? 'text-rose-500' : ''}>Sisa {x.left} hari.</span></p>
                  </div>
                  <button disabled={busy} onClick={() => act('POST', { id: x.id }, 'Tugas dipulihkan.')} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-moss/10 px-3 py-2 text-sm font-medium text-moss hover:bg-moss/20 disabled:opacity-50"><FiRotateCcw size={14} />Pulihkan</button>
                  {canPurge && <button disabled={busy} aria-label={`Hapus permanen: ${x.title}`} title="Hapus permanen" onClick={() => { if (confirm(`Hapus permanen "${x.title}"? Tidak bisa dikembalikan.`)) act('DELETE', { id: x.id }, 'Tugas dihapus permanen.'); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink/50 hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"><FiTrash2 size={15} /></button>}
                </li>
              ))}
            </ul>
          )}
        </div>
        {canPurge && !!items?.length && (
          <div className="border-t border-ink/10 px-5 py-3 text-right">
            <button disabled={busy} onClick={() => { if (confirm(`Hapus permanen ${items.length} tugas? Tidak bisa dikembalikan.`)) act('DELETE', { all: true }, 'Tempat Sampah dikosongkan.'); }} className="text-sm font-medium text-rose-500 hover:underline disabled:opacity-50">Kosongkan Tempat Sampah</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
