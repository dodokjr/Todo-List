'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { DEFAULT_VIEWS, type WsSettings } from '@/lib/wsettings';

type Ws = { id: string; name: string; type: string; code: string; visibility?: string; description?: string };
const input = 'w-full rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-sm outline-none transition focus:border-moss focus:ring-4 focus:ring-moss/15 disabled:opacity-60';
const box = 'space-y-4 rounded-2xl border border-ink/10 bg-card p-5';

export default function FolderSettings({ ws, settings, isAdmin, onDelete }: { ws: Ws; settings: WsSettings; isAdmin: boolean; onDelete: () => void }) {
  const r = useRouter();
  const team = ws.type === 'team';
  const [name, setName] = useState(ws.name);
  const [description, setDesc] = useState(ws.description || '');
  const [visibility, setVis] = useState(ws.visibility === 'public' ? 'public' : 'private');
  const [s, setS] = useState(settings);
  const [busy, setBusy] = useState(false);

  const patch = async (body: object, ok: string) => {
    setBusy(true);
    try {
      const x = await fetch('/api/workspaces/' + ws.id, { method: 'PATCH', body: JSON.stringify(body) });
      if (!x.ok) toast.error((await x.json().catch(() => ({}))).error || 'Gagal menyimpan pengaturan');
      else { toast.success(ok); r.refresh(); }
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy(false);
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    patch({ name, description, settings: s, ...(team ? { visibility } : {}) }, 'Pengaturan folder disimpan.');
  };

  const select = (label: string, value: string, onChange: (v: string) => void, options: [string, string][]) => (
    <label className="block text-sm font-medium">
      <span className="mb-1.5 block">{label}</span>
      <select disabled={!isAdmin} value={value} onChange={(e) => onChange(e.target.value)} className={`${input} bg-card`}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!isAdmin && <p className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-600 dark:text-amber-300">Hanya admin yang bisa mengubah pengaturan folder ini.</p>}
      <form onSubmit={save} className={box}>
        <h2 className="font-display text-lg font-semibold">Pengaturan folder</h2>
        <label className="block text-sm font-medium">
          <span className="mb-1.5 block">Nama folder</span>
          <input required maxLength={60} disabled={!isAdmin} value={name} onChange={(e) => setName(e.target.value)} className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1.5 block">Deskripsi (opsional)</span>
          <textarea rows={2} maxLength={140} disabled={!isAdmin} value={description} onChange={(e) => setDesc(e.target.value)} className={`${input} resize-none`} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {select('Tampilan awal saat dibuka', s.defaultView, (v) => setS({ ...s, defaultView: v }), DEFAULT_VIEWS)}
          {select('Prioritas bawaan tugas baru', s.defaultPriority, (v) => setS({ ...s, defaultPriority: v as WsSettings['defaultPriority'] }), [['low', 'Rendah'], ['med', 'Sedang'], ['high', 'Tinggi']])}
          {team && select('Siapa boleh mengubah catatan', s.noteEdit, (v) => setS({ ...s, noteEdit: v as WsSettings['noteEdit'] }), [['all', 'Semua anggota'], ['author', 'Pembuat dan admin']])}
          {team && select('Visibilitas', visibility, setVis, [['private', 'Privat (gabung lewat ID)'], ['public', 'Publik (tampil di Jelajahi)']])}
        </div>
        {isAdmin && <button disabled={busy || !name.trim()} className="rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan pengaturan'}</button>}
      </form>

      {team && isAdmin && (
        <div className={box}>
          <h2 className="font-display text-lg font-semibold">ID tim dan penghapusan</h2>
          <p className="text-sm text-ink/60">ID sekarang: <b>{ws.code}</b>. Buat ID baru bila ID lama bocor; anggota yang sudah masuk tidak terpengaruh.</p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => { if (confirm('Buat ID baru? ID lama tidak bisa dipakai lagi.')) patch({ regenCode: true }, 'ID tim baru dibuat.'); }} className="flex items-center gap-2 rounded-xl border border-ink/15 px-3.5 py-2 text-sm hover:border-moss/50 hover:bg-moss/10"><FiRefreshCw size={14} />Buat ID tim baru</button>
            <button onClick={onDelete} className="flex items-center gap-2 rounded-xl border border-rose-500/40 px-3.5 py-2 text-sm text-rose-500 hover:bg-rose-500/10"><FiTrash2 size={14} />Hapus tim</button>
          </div>
        </div>
      )}
    </div>
  );
}
