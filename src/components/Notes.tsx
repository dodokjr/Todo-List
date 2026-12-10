'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiBookmark, FiPlus, FiTrash2, FiArrowLeft } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { RESYNC_EVENT } from './PresenceBeacon';
import type { NoteEdit } from '@/lib/wsettings';

export const NOTES_EVENT = 'tf-notes'; // diteruskan Board saat SSE mengirim 'notes'
type Note = { id: string; userId: string; author: string; title: string; body: string; pinned: boolean; updatedAt: string };
type Draft = { id: string; title: string; body: string; updatedAt: string };

const input = 'w-full rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 outline-none transition focus:border-moss focus:ring-4 focus:ring-moss/15';
const when = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Notes({ wid, me, isAdmin }: { wid: string; me: string; isAdmin: boolean }) {
  const url = `/api/workspaces/${wid}/notes`;
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [noteEdit, setNoteEdit] = useState<NoteEdit>('all');
  const [draft, setDraft] = useState<Draft | null>(null); // id '' = catatan baru
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error();
      const d = await r.json(); setNotes(d.notes); setNoteEdit(d.noteEdit);
    } catch { setNotes((n) => n || []); toast.error('Gagal memuat catatan.'); }
  }, [url]);

  // Dimuat hanya saat tab Catatan dibuka; disegarkan lewat sinyal real-time
  useEffect(() => {
    load();
    window.addEventListener(NOTES_EVENT, load); window.addEventListener(RESYNC_EVENT, load);
    return () => { window.removeEventListener(NOTES_EVENT, load); window.removeEventListener(RESYNC_EVENT, load); };
  }, [load]);

  const send = async (method: string, body: object) => {
    setBusy(true);
    try {
      const r = await fetch(url, { method, body: JSON.stringify(body) });
      if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error || 'Gagal menyimpan'); return false; }
      await load(); return true;
    } catch { toast.error('Koneksi bermasalah.'); return false; }
    finally { setBusy(false); }
  };

  if (!notes) return <p className="py-10 text-center text-sm text-ink/50">Memuat catatan…</p>;

  if (draft) {
    const cur = notes.find((n) => n.id === draft.id);
    const canEdit = !cur || noteEdit === 'all' || cur.userId === me || isAdmin;
    const canDelete = !!cur && (cur.userId === me || isAdmin);
    const dirty = !cur || cur.title !== draft.title || cur.body !== draft.body;
    const close = () => { if (!dirty || (!draft.title && !draft.body) || confirm('Buang perubahan yang belum disimpan?')) setDraft(null); };
    const save = async (e: React.FormEvent) => {
      e.preventDefault();
      if (await send(draft.id ? 'PATCH' : 'POST', draft.id ? draft : { title: draft.title, body: draft.body })) { toast.success('Catatan disimpan.'); setDraft(null); }
    };
    return (
      <form onSubmit={save} className="space-y-3 rounded-2xl border border-ink/10 bg-card p-4 sm:p-5">
        <button type="button" onClick={close} className="flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink"><FiArrowLeft />Semua catatan</button>
        <input autoFocus={!draft.id} required maxLength={100} readOnly={!canEdit} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Judul catatan" aria-label="Judul catatan" className={`${input} font-display text-lg font-semibold`} />
        <textarea maxLength={10000} readOnly={!canEdit} rows={14} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} placeholder="Tulis di sini…" aria-label="Isi catatan" className={`${input} resize-y text-sm leading-relaxed`} />
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && <button disabled={busy || !dirty || !draft.title.trim()} className="rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan'}</button>}
          <span className="text-xs text-ink/45">{canEdit ? `${draft.body.length}/10000` : 'Hanya pembuat atau admin yang bisa mengubah.'}</span>
          {canDelete && (
            <button type="button" disabled={busy} onClick={async () => { if (confirm('Hapus catatan ini?') && (await send('DELETE', { id: draft.id }))) setDraft(null); }} className="ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-rose-500 hover:bg-rose-500/10"><FiTrash2 />Hapus</button>
          )}
        </div>
      </form>
    );
  }

  const k = q.trim().toLowerCase();
  const list = notes
    .filter((n) => !k || n.title.toLowerCase().includes(k) || n.body.toLowerCase().includes(k))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari catatan…" aria-label="Cari catatan" className={`${input} min-w-0 flex-1 text-sm`} />
        <button onClick={() => setDraft({ id: '', title: '', body: '', updatedAt: '' })} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white"><FiPlus />Catatan baru</button>
      </div>
      {!list.length ? (
        <p className="rounded-xl border border-dashed border-ink/10 py-10 text-center text-sm text-ink/45">{k ? 'Tidak ada yang cocok.' : 'Belum ada catatan di folder ini.'}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((n) => (
            <li key={n.id} className={`relative rounded-2xl border bg-card transition hover:border-moss/40 ${n.pinned ? 'border-moss/40' : 'border-ink/10'}`}>
              <button onClick={() => setDraft({ id: n.id, title: n.title, body: n.body, updatedAt: n.updatedAt })} className="block h-full w-full p-4 text-left">
                <b className="block truncate pr-8">{n.title}</b>
                <span className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-sm text-ink/65">{n.body || 'Kosong'}</span>
                <span className="mt-3 block text-xs text-ink/40">{n.userId === me ? 'Kamu' : n.author} · {when(n.updatedAt)}</span>
              </button>
              {(noteEdit === 'all' || n.userId === me || isAdmin) && (
                <button disabled={busy} onClick={() => send('PATCH', { id: n.id, pinned: !n.pinned })} aria-pressed={n.pinned} aria-label={n.pinned ? 'Lepas sematan' : 'Sematkan'} title={n.pinned ? 'Lepas sematan' : 'Sematkan'} className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg hover:bg-ink/10 ${n.pinned ? 'text-moss' : 'text-ink/35'}`}>
                  <FiBookmark className={n.pinned ? 'fill-current' : ''} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
