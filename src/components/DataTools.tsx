'use client';
import { useRef, useState } from 'react';
import { FiDownload, FiUpload, FiCalendar, FiMoreVertical, FiCloud, FiRss, FiTrash2 } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { csvToTasks, download, tasksToCsv, tasksToIcs } from '@/lib/io';
import type { T } from './t';
import Trash from './Trash';

// Impor tugas dari CSV, ekspor ke CSV, dan ekspor ke kalender (.ics)
export default function DataTools({ wid, wsName, tasks, nameOf, onImported }: { wid: string; wsName: string; tasks: T[]; nameOf: (u: string) => string; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trash, setTrash] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const slug = wsName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tugas';

  // Backup tugas folder ini ke Google Spreadsheet (hanya admin; server memeriksa lagi)
  const backup = async () => {
    setOpen(false); setBusy(true);
    try {
      const x = await fetch(`/api/workspaces/${wid}/backup`, { method: 'POST' }); const d = await x.json().catch(() => ({}));
      if (x.ok) { toast.success(`${d.count} tugas dicadangkan ke Google Spreadsheet.`); if (d.url) window.open(d.url, '_blank', 'noopener'); } else toast.error(d.error || 'Backup gagal.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy(false);
  };
  // Tautan langganan kalender: ditempel sekali di Google/Apple Calendar, lalu tugasmu ikut diperbarui otomatis
  const subscribe = async () => {
    setOpen(false);
    try {
      const x = await fetch('/api/calendar/link'); const d = await x.json().catch(() => ({}));
      if (!x.ok || !d.url) { toast.error(d.error || 'Gagal membuat tautan kalender.'); return; }
      try { await navigator.clipboard.writeText(d.url); toast.success('Tautan langganan disalin. Di Google Calendar: Tambah kalender lain, Dari URL, lalu tempel.'); }
      catch { window.prompt('Salin tautan langganan kalender ini:', d.url); }
    } catch { toast.error('Koneksi bermasalah.'); }
  };
  const onFile = async (f?: File) => {
    if (!f) return; setOpen(false);
    if (f.size > 1_000_000) { toast.error('Berkas terlalu besar (maksimal 1 MB).'); return; }
    const rows = csvToTasks(await f.text());
    if (!rows.length) { toast.error('CSV tidak terbaca. Pastikan baris pertama memuat kolom "judul".'); return; }
    if (!confirm(`Impor ${Math.min(rows.length, 200)} tugas ke folder ini?${rows.length > 200 ? ' (maksimal 200 baris per impor)' : ''}`)) return;
    setBusy(true);
    try {
      const x = await fetch(`/api/workspaces/${wid}/import`, { method: 'POST', body: JSON.stringify({ tasks: rows }) }); const d = await x.json().catch(() => ({}));
      if (x.ok) { toast.success(`${d.imported} tugas diimpor.`); onImported(); } else toast.error(d.error || 'Gagal mengimpor.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy(false);
  };
  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-moss/10 hover:text-moss disabled:opacity-50';
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Impor, ekspor, dan Tempat Sampah" title="Impor / ekspor / Tempat Sampah" className={`grid h-[2.6rem] w-10 place-items-center rounded-xl transition active:scale-95 ${open ? 'bg-moss/10 text-moss' : 'bg-ink/5 text-ink/70 hover:text-ink'}`}><FiMoreVertical size={16} /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div role="menu" className="a-pop absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-ink/10 bg-card p-1.5 shadow-xl">
            <button role="menuitem" className={item} disabled={busy} onClick={() => file.current?.click()}><FiUpload size={15} />Impor tugas dari CSV</button>
            <button role="menuitem" className={item} disabled={!tasks.length} onClick={() => { download(`${slug}-tugas.csv`, tasksToCsv(tasks, nameOf), 'text/csv'); setOpen(false); }}><FiDownload size={15} />Ekspor tugas ke CSV</button>
            <button role="menuitem" className={item} disabled={!tasks.some((t) => t.due || t.start)} onClick={() => { download(`${slug}.ics`, tasksToIcs(tasks, wsName), 'text/calendar'); setOpen(false); toast.success('Berkas .ics diunduh. Buka di Google/Apple Calendar untuk mengimpor.'); }}><FiCalendar size={15} />Ekspor ke kalender (.ics)</button>
            <button role="menuitem" className={item} onClick={subscribe}><FiRss size={15} />Salin tautan langganan kalender</button>
            <button role="menuitem" className={item} disabled={busy} onClick={backup}><FiCloud size={15} />Backup ke Google Spreadsheet</button>
            <button role="menuitem" className={item} onClick={() => { setOpen(false); setTrash(true); }}><FiTrash2 size={15} />Tempat Sampah</button>
            <p className="px-3 pb-1.5 pt-1 text-[11px] leading-snug text-ink/45">Kolom CSV: judul, prioritas, status, mulai, tenggat, penanggung_jawab, label. Tanggal YYYY-MM-DD atau DD/MM/YYYY.</p>
          </div>
        </>
      )}
      {trash && <Trash wid={wid} nameOf={nameOf} onRestored={onImported} onClose={() => setTrash(false)} />}
      <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
