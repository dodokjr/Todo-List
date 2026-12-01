'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { FiSearch, FiCornerDownLeft } from 'react-icons/fi';

export type Cmd = {
  id: string;
  group: string;
  label: string;
  sub?: string;
  icon: ReactNode;
  keywords?: string;
  run: () => void;
};

const CSS = `
@keyframes cp-fade{from{opacity:0}to{opacity:1}}
@keyframes cp-fade-out{to{opacity:0}}
@keyframes cp-pop{from{opacity:0;transform:translateY(-14px) scale(.97)}to{opacity:1;transform:none}}
@keyframes cp-pop-out{to{opacity:0;transform:translateY(-10px) scale(.98)}}
@keyframes cp-row{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
.cp-fade{animation:cp-fade .2s ease both}
.cp-fade-out{animation:cp-fade-out .18s ease both}
.cp-pop{animation:cp-pop .28s cubic-bezier(.2,.8,.2,1) both}
.cp-pop-out{animation:cp-pop-out .18s ease-in both}
.cp-row{animation:cp-row .25s ease both}
@media (prefers-reduced-motion:reduce){.cp-fade,.cp-fade-out,.cp-pop,.cp-pop-out,.cp-row{animation:none!important}}
`;

function score(query: string, c: Cmd) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return 1;
  const label = c.label.toLowerCase();
  const hay = `${label} ${c.sub ?? ''} ${c.keywords ?? ''}`.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (!hay.includes(t)) return 0;
    s += label.startsWith(t) ? 4 : label.includes(t) ? 3 : 1;
  }
  return s;
}

export default function CommandPalette({
  open,
  onClose,
  items,
  placeholder = 'Ketik perintah atau cari…',
  remote,
}: {
  open: boolean;
  onClose: () => void;
  items: Cmd[];
  placeholder?: string;
  remote?: (q: string) => Promise<Cmd[]>; // pencarian tambahan (mis. judul tugas di semua folder), dipanggil setelah jeda ketik
}) {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [extra, setExtra] = useState<Cmd[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Mount / unmount dengan animasi keluar
  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
      setQuery('');
      setActive(0);
      return;
    }
    if (!mounted) return;
    setLeaving(true);
    const t = setTimeout(() => setMounted(false), 180);
    return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kunci scroll halaman saat terbuka
  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  useEffect(() => {
    const q = query.trim();
    if (!remote || q.length < 2) { setExtra([]); return; }
    let off = false;
    const t = setTimeout(() => { remote(q).then((r) => { if (!off) setExtra(r.map((c) => ({ ...c, keywords: `${c.keywords || ''} ${q}` }))); }).catch(() => { if (!off) setExtra([]); }); }, 250);
    return () => { off = true; clearTimeout(t); };
  }, [query, remote]);

  const results = useMemo(() => {
    const scored = [...items, ...extra]
      .map((c, i) => ({ c, s: score(query, c), i }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.c);

    const order: string[] = [];
    for (const c of scored) if (!order.includes(c.group)) order.push(c.group);
    const groups = order.map((g) => ({ g, rows: scored.filter((c) => c.group === g) }));
    return { groups, flat: groups.flatMap((x) => x.rows) };
  }, [items, extra, query]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [active, results]);

  if (!mounted) return null;

  const pick = (c?: Cmd) => {
    if (!c) return;
    onClose();
    c.run();
  };

  const onKey = (e: KeyboardEvent) => {
    const n = results.flat.length;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (n) setActive((a) => (a + 1) % n);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (n) setActive((a) => (a - 1 + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(results.flat[active]);
    }
  };

  let idx = -1;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="fixed inset-0 z-[70]" onKeyDown={onKey}>
        <div className={`absolute inset-0 bg-black/55 backdrop-blur-sm ${leaving ? 'cp-fade-out' : 'cp-fade'}`} onClick={onClose} />

        <div
          role="dialog"
          aria-modal="true"
          aria-label="Palet perintah"
          className={`relative mx-auto mt-4 w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-2xl border border-ink/15 bg-card shadow-2xl shadow-black/40 md:mt-[14vh] ${leaving ? 'cp-pop-out' : 'cp-pop'}`}
        >
          <div className="flex items-center gap-3 border-b border-ink/10 px-4">
            <FiSearch className="shrink-0 text-ink/50" />
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              placeholder={placeholder}
              role="combobox"
              aria-expanded
              aria-controls="cp-list"
              autoComplete="off"
              spellCheck={false}
              className="h-14 w-full bg-transparent text-base outline-none placeholder:text-ink/40"
            />
            <kbd className="hidden shrink-0 rounded-md border border-ink/15 px-1.5 py-0.5 font-mono text-[10px] text-ink/50 sm:block">ESC</kbd>
          </div>

          <div id="cp-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
            {results.flat.length === 0 && (
              <p className="px-3 py-10 text-center text-sm text-ink/55">Tidak ada hasil untuk “{query}”.</p>
            )}

            {results.groups.map(({ g, rows }) => (
              <div key={g} className="mb-1">
                <p className="px-3 pb-1 pt-2 font-mono text-[10px] uppercase tracking-widest text-ink/40">{g}</p>
                {rows.map((c) => {
                  idx += 1;
                  const i = idx;
                  const on = i === active;
                  return (
                    <button
                      key={c.id}
                      ref={on ? activeRef : undefined}
                      role="option"
                      aria-selected={on}
                      onMouseMove={() => setActive(i)}
                      onClick={() => pick(c)}
                      style={{ animationDelay: `${Math.min(i, 8) * 18}ms` }}
                      className={`cp-row flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${on ? 'bg-moss text-white' : 'hover:bg-moss/10'}`}
                    >
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${on ? 'bg-white/20' : 'bg-moss/10 text-moss'}`}>{c.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.label}</span>
                        {c.sub && <span className={`block truncate text-xs ${on ? 'text-white/75' : 'text-ink/55'}`}>{c.sub}</span>}
                      </span>
                      {on && <FiCornerDownLeft className="shrink-0 opacity-80" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="hidden items-center gap-4 border-t border-ink/10 px-4 py-2.5 font-mono text-[11px] text-ink/50 sm:flex">
            <span>↑↓ pilih</span>
            <span>↵ buka</span>
            <span>esc tutup</span>
          </div>
        </div>
      </div>
    </>
  );
}