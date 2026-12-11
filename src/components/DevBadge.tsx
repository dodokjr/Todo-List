'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FiAward } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { MarkIcon } from './UserBadge';
import { PRESET_LIST } from '@/lib/badgelist';
import type { Mark } from '@/lib/badgelist';

export default function DevBadge({ user, onSaved }: { user: { id: string; name: string; badge?: Mark | null }; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emoji, setEmoji] = useState('');
  const [label, setLabel] = useState('');
  const save = async (body: object) => {
    setBusy(true);
    const r = await fetch('/api/dev/badges', { method: 'POST', body: JSON.stringify({ userId: user.id, ...body }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) { toast.error((await r?.json().catch(() => ({})))?.error || 'Gagal menyimpan tanda.'); return; }
    toast.success(`Tanda ${user.name} diperbarui.`); setOpen(false); onSaved();
  };
  const btn = 'flex items-center justify-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-sm hover:bg-moss/10 disabled:opacity-50';
  return (
    <>
      <button onClick={() => { setEmoji(user.badge?.type === 'custom' ? user.badge.emoji : ''); setLabel(user.badge?.type === 'custom' ? user.badge.label : ''); setOpen(true); }} aria-label={`Beri tanda untuk ${user.name}`} title="Beri tanda" className="inline-grid h-9 w-9 place-items-center rounded-xl text-ink/50 hover:bg-moss/10 hover:text-moss"><FiAward size={15} /></button>
      {open && createPortal(
        <div className="a-fade fixed inset-0 z-[55] grid place-items-center bg-black/50 p-4 text-left" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Tanda untuk ${user.name}`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)} className="a-rise w-full max-w-sm space-y-4 rounded-3xl border border-ink/10 bg-card p-5 shadow-xl">
            <h2 className="font-semibold">Tanda untuk {user.name}</h2>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_LIST.map((m, i) => <button key={m.type} autoFocus={!i} disabled={busy} aria-pressed={user.badge?.type === m.type} onClick={() => save({ type: m.type })} className={`${btn} ${user.badge?.type === m.type ? 'bg-moss/10 ring-1 ring-moss' : ''}`}><MarkIcon mark={m} />{m.label}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); save({ type: 'custom', emoji, label }); }} className="space-y-2">
              <p className="text-sm text-ink/60">Atau buat sendiri</p>
              <div className="flex gap-2">
                <input className="inp !w-16 text-center" aria-label="Emoji" placeholder="🎓" value={emoji} maxLength={16} onChange={(e) => setEmoji(e.target.value)} />
                <input className="inp min-w-0 flex-1" aria-label="Nama tanda" placeholder="Nama tanda" value={label} maxLength={30} onChange={(e) => setLabel(e.target.value)} />
              </div>
              <button disabled={busy || !emoji.trim() || !label.trim()} className="w-full rounded-xl bg-moss px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Pasang tanda</button>
            </form>
            <div className="flex justify-between text-sm">
              {user.badge ? <button disabled={busy} onClick={() => save({ type: 'none' })} className="text-rose-500 hover:underline">Cabut tanda</button> : <span />}
              <button onClick={() => setOpen(false)} className="text-ink/60 hover:underline">Batal</button>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}
