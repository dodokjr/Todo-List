'use client';
import { useEffect, useRef, useState } from 'react';
import { FiSearch, FiSmile, FiImage } from 'react-icons/fi';

// Pemilih emoji + stiker untuk chat. Emoji: daftar lokal per kategori. Stiker: dicari lewat /api/stickers (GIPHY/Tenor bila ada kunci, jika tidak stiker Noto bergerak).
type Item = { id: string; url: string; preview: string; title?: string };
const CATS: { id: string; icon: string; label: string; list: string }[] = [
  { id: 'smile', icon: '😀', label: 'Wajah', list: '😀😃😄😁😆😅😂🤣🥲☺️😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🥸🤩🥳😏😒😞😔😟😕🙁☹️😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🫣🤗🫡🤔🫢🤭🤫🤥😶😐😑😬🙄😯😦😧😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👹👺🤡💩👻💀☠️👽🤖🎃' },
  { id: 'hand', icon: '👍', label: 'Tangan', list: '👍👎👊✊🤛🤜👏🙌🫶👐🤲🤝🙏✌️🤞🫰🤟🤘👌🤌🤏👈👉👆👇☝️✋🤚🖐️🖖👋🤙💪🦾🖕✍️🤳💅🙋🙇🤦🤷' },
  { id: 'heart', icon: '❤️', label: 'Hati', list: '❤️🧡💛💚💙💜🖤🤍🤎💔❤️‍🔥❣️💕💞💓💗💖💘💝💟☮️✨⭐🌟💫💥💢💦💨🕳️💬💭💤🔥🎉🎊🎈🎁🏆🥇🎯✅❌❓❗💯' },
  { id: 'animal', icon: '🐶', label: 'Hewan', list: '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🙈🙉🙊🐔🐧🐦🐤🦆🦅🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐢🐍🐙🦑🦐🦀🐡🐠🐟🐬🐳🐋🦈🐊🐅🐘🦒🦘🐕🐈🌵🌲🌳🌴🌱🍀🌷🌹🌻🌼🌸🍁' },
  { id: 'food', icon: '🍕', label: 'Makanan', list: '🍏🍎🍐🍊🍋🍌🍉🍇🍓🫐🍒🍑🥭🍍🥥🥝🍅🥑🍆🥕🌽🌶️🥔🍞🧀🥚🍳🥞🥓🍗🍖🌭🍔🍟🍕🥪🌮🌯🍜🍝🍣🍤🍙🍚🍛🍦🍩🍪🎂🍰🧁🍫🍬🍭🍿☕🍵🧋🥤🍺🍻🥂🍷' },
  { id: 'obj', icon: '💻', label: 'Benda', list: '⌚📱💻⌨️🖥️🖨️🖱️💾📷🎥📺📻⏰⏳💡🔦📚📖📝✏️📌📎📅📆📊📈📉🗂️📁🔒🔑🔨⚙️🧰🔧💰💳💎🚀✈️🚗🚲🏠🌍🌙☀️⛅🌧️⚡❄️🌈☔' },
];
const RECENT = 'tf-emoji-recent-v1';
const loadRecent = (): string[] => { try { const a = JSON.parse(localStorage.getItem(RECENT) || '[]'); return Array.isArray(a) ? a.slice(0, 16) : []; } catch { return []; } };
const saveRecent = (e: string) => { try { localStorage.setItem(RECENT, JSON.stringify([e, ...loadRecent().filter((x) => x !== e)].slice(0, 16))); } catch {} };
const glyphs = (s: string) => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment).filter((g) => /\p{Extended_Pictographic}/u.test(g));

// mode 'full' = emoji + stiker (kolom pesan); 'react' = hanya emoji untuk memilih reaksi (stiker tidak ada)
export default function EmojiPicker({ mode = 'full', onEmoji, onSticker, onClose, className = '' }: { mode?: 'full' | 'react'; onEmoji: (e: string) => void; onSticker?: (url: string) => void; onClose: () => void; className?: string }) {
  const [tab, setTab] = useState<'emoji' | 'sticker'>('emoji');
  const [cat, setCat] = useState('smile');
  const [recent, setRecent] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [st, setSt] = useState<{ busy: boolean; items: Item[]; source: string; err: string }>({ busy: false, items: [], source: '', err: '' });
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => setRecent(loadRecent()), []);
  useEffect(() => { // tutup saat klik di luar / Escape
    const down = (e: MouseEvent | TouchEvent) => { const t = e.target as HTMLElement; if (root.current && !root.current.contains(t) && !t.closest?.('[data-emoji-toggle]')) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', down); document.addEventListener('touchstart', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('touchstart', down); document.removeEventListener('keydown', key); };
  }, [onClose]);
  useEffect(() => { // cari stiker (ditunda 350 ms saat mengetik)
    if (tab !== 'sticker') return; let off = false; const ac = new AbortController();
    setSt((s) => ({ ...s, busy: true, err: '' }));
    const t = setTimeout(() => {
      fetch(`/api/stickers?q=${encodeURIComponent(q.trim())}`, { signal: ac.signal }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (!off) setSt({ busy: false, items: d.items || [], source: d.source || '', err: '' }); })
        .catch(() => { if (!off && !ac.signal.aborted) setSt({ busy: false, items: [], source: '', err: 'Stiker gagal dimuat.' }); });
    }, q ? 350 : 0);
    return () => { off = true; ac.abort(); clearTimeout(t); };
  }, [tab, q]);

  const pick = (e: string) => { saveRecent(e); setRecent(loadRecent()); onEmoji(e); };
  const all = CATS.flatMap((c) => glyphs(c.list));
  const shown = q.trim() && tab === 'emoji' ? [] : glyphs(CATS.find((c) => c.id === cat)!.list);
  return (
    <div ref={root} role="dialog" aria-label="Pilih emoji atau stiker" className={`a-pop relative z-30 flex w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-card shadow-2xl ${className}`}>
      {mode === 'full' && (
        <div className="flex gap-1 border-b border-ink/10 p-1.5 text-xs font-medium">
          {([['emoji', 'Emoji', FiSmile], ['sticker', 'Stiker', FiImage]] as const).map(([id, l, I]) => (
            <button key={id} type="button" onClick={() => { setTab(id); setQ(''); }} aria-pressed={tab === id} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 transition ${tab === id ? 'bg-moss/15 text-moss' : 'text-ink/55 hover:bg-ink/5'}`}><I size={13} />{l}</button>
          ))}
        </div>
      )}
      {tab === 'sticker' && (
        <>
          <label className="relative m-2 mb-1 block"><FiSearch size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={40} placeholder="Cari stiker…" aria-label="Cari stiker" className="w-full rounded-lg border border-ink/10 bg-ink/5 py-1.5 pl-8 pr-2 text-base outline-none focus:border-moss sm:text-sm" /></label>
          <div className="h-56 overscroll-contain overflow-y-auto p-2">
            {st.err && <p className="py-8 text-center text-xs text-rose-500">{st.err}</p>}
            {!st.err && !st.busy && st.items.length === 0 && <p className="py-8 text-center text-xs text-ink/45">Stiker tidak ditemukan.</p>}
            {!st.err && st.busy && st.items.length === 0 && <p className="py-8 text-center text-xs text-ink/45">Memuat stiker…</p>}
            <div className="grid grid-cols-4 gap-1.5">
              {st.items.map((s) => (
                <button key={s.id} type="button" onClick={() => onSticker?.(s.url)} title={s.title} className="grid aspect-square place-items-center rounded-xl p-1 transition hover:bg-ink/5 active:scale-90">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.preview} alt={s.title || 'Stiker'} loading="lazy" referrerPolicy="no-referrer" className="max-h-full max-w-full object-contain" />
                </button>
              ))}
            </div>
          </div>
          {st.source && <p className="border-t border-ink/10 px-3 py-1 text-[10px] text-ink/40">{st.source === 'giphy' ? 'Stiker oleh GIPHY' : st.source === 'tenor' ? 'Stiker oleh Tenor' : 'Stiker Noto Emoji (Google)'}</p>}
        </>
      )}
      {tab === 'emoji' && (
        <>
          <div className="flex gap-0.5 overflow-x-auto border-b border-ink/10 px-1.5 py-1">
            {recent.length > 0 && <button type="button" onClick={() => setCat('recent')} aria-label="Terakhir dipakai" title="Terakhir dipakai" className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base ${cat === 'recent' ? 'bg-moss/15' : 'hover:bg-ink/5'}`}>🕘</button>}
            {CATS.map((c) => <button key={c.id} type="button" onClick={() => setCat(c.id)} aria-label={c.label} title={c.label} className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base ${cat === c.id ? 'bg-moss/15' : 'hover:bg-ink/5'}`}>{c.icon}</button>)}
          </div>
          <div className="grid h-56 grid-cols-8 content-start gap-0.5 overscroll-contain overflow-y-auto p-2">
            {(cat === 'recent' ? recent : shown.length ? shown : all).map((e, i) => (
              <button key={e + i} type="button" onClick={() => pick(e)} className="grid h-9 w-full place-items-center rounded-lg text-xl transition hover:scale-125 hover:bg-ink/5 active:scale-90">{e}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
