'use client';
import UserBadge from '@/components/UserBadge';
import type { M } from './Members';

// Saran @mention saat mengetik. Dipakai di Chat dan komentar tugas.
export type MState = { start: number; caret: number; list: M[] };
export function mentionState(text: string, caret: number, ms: M[], me: string): MState | null {
  const m = /(^|\s)@([\p{L}\p{N}_]{0,20})$/u.exec(text.slice(0, caret)); if (!m) return null;
  const q = m[2].toLowerCase();
  const list = ms.filter((x) => x.userId !== me && x.name.toLowerCase().includes(q))
    .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name)).slice(0, 5);
  return list.length ? { start: caret - m[2].length - 1, caret, list } : null;
}
// Sisipkan nama (nama depan bila unik di tim, selain itu nama lengkap) dan kembalikan teks + posisi kursor baru
export function applyMention(text: string, st: MState, m: M, ms: M[]) {
  const first = m.name.trim().split(/\s+/)[0];
  const tag = '@' + (ms.filter((x) => x.name.trim().split(/\s+/)[0].toLowerCase() === first.toLowerCase()).length === 1 ? first : m.name.trim()) + ' ';
  return { text: text.slice(0, st.start) + tag + text.slice(st.caret), caret: st.start + tag.length };
}

export function MentionPop({ st, idx, onPick, onHover }: { st: MState | null; idx: number; onPick: (m: M) => void; onHover: (i: number) => void }) {
  if (!st) return null;
  return (
    <div role="listbox" aria-label="Sebut anggota" className="a-pop absolute bottom-full left-0 z-20 mb-2 w-60 overflow-hidden rounded-xl border border-ink/10 bg-card p-1 shadow-xl">
      {st.list.map((m, i) => (
        <button key={m.userId} type="button" role="option" aria-selected={i === idx} onMouseDown={(e) => { e.preventDefault(); onPick(m); }} onMouseMove={() => onHover(i)}
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${i === idx ? 'bg-moss text-white' : 'hover:bg-moss/10'}`}>
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${i === idx ? 'bg-white/20' : 'bg-moss/10 text-moss'}`}>{m.name.trim()[0]?.toUpperCase()}</span>
          <span className="truncate">{m.name}</span><UserBadge uid={m.userId} />
        </button>
      ))}
    </div>
  );
}
