'use client';
import UserBadge from '@/components/UserBadge';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiCheck, FiChevronDown, FiCopy, FiCornerUpLeft, FiSmile, FiImage, FiLock, FiMessageCircle, FiSearch, FiSend, FiSlash, FiTrash2, FiUpload, FiUserMinus, FiUserPlus, FiX } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { Dot, Status, useTick } from '@/components/Presence';
import { INBOX_EVENT, RESYNC_EVENT } from '@/components/PresenceBeacon';
import { everyVisible } from '@/lib/visible';
import EmojiPicker from '@/components/EmojiPicker';
import { stickerOf, stickerText, preview } from '@/lib/stickers';

type Friend = { pinned?: boolean; contactId: string; userId: string; name: string; online: boolean; lastSeen: string; peerSeen?: string; unread: number; last: { text: string; createdAt: string; mine: boolean } | null };
type Pend = { contactId: string; userId: string; name: string; createdAt: string };
type Data = { me: { id: string; name: string }; friends: Friend[]; incoming: Pend[]; outgoing: Pend[] };
// pending: pesan baru yang belum dikonfirmasi server (tampil langsung, jam kecil) atau gagal (bisa dicoba lagi). cid: id lokal agar elemen tidak dibuat ulang saat id server datang.
type Msg = { id: string; contactId: string; from: string; to: string; name: string; text: string; createdAt: string; pending?: 'sending' | 'failed'; cid?: string; deleted?: boolean; reacts?: Record<string, string[]>; replyTo?: string };
// Latar belakang chat: pilihan disimpan di perangkat ini (localStorage). 'default' = tampilan bawaan; 'img' = gambar sendiri (diperkecil dulu).
type Bg = { id: string; img?: string };
const BG_LS = 'tf-chat-bg-v1';
const QUICK = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const BGS: { id: string; label: string; css: string }[] = [
  { id: 'sage', label: 'Hijau', css: 'linear-gradient(160deg,#e3efe7,#cfe3d8)' },
  { id: 'sky', label: 'Langit', css: 'linear-gradient(160deg,#e0eefb,#cfe0f7)' },
  { id: 'sunset', label: 'Senja', css: 'linear-gradient(160deg,#fde7d9,#f8d3dc)' },
  { id: 'lavender', label: 'Lavender', css: 'linear-gradient(160deg,#ece6fb,#dcd3f5)' },
  { id: 'sand', label: 'Pasir', css: 'linear-gradient(160deg,#f4ecdc,#e9dcc3)' },
  { id: 'night', label: 'Malam', css: 'linear-gradient(160deg,#0f1b2d,#16263d)' },
  { id: 'forest', label: 'Hutan', css: 'linear-gradient(160deg,#10261f,#1b3a2f)' },
  { id: 'graphite', label: 'Grafit', css: '#1c1f26' },
];
const bgCss = (b: Bg) => (b.id === 'img' && b.img ? `center / cover no-repeat url(${b.img})` : BGS.find((x) => x.id === b.id)?.css || '');
// Perkecil gambar (maks. 1280px, JPEG) supaya muat di localStorage
const shrink = (file: File) => new Promise<string>((ok, no) => {
  const url = URL.createObjectURL(file); const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 1280 / Math.max(im.width, im.height)); const c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.72));
  };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error('bad')); }; im.src = url;
});
const byLast = (a: Friend, b: Friend) => (b.last?.createdAt || '').localeCompare(a.last?.createdAt || '') || a.name.localeCompare(b.name, 'id');

const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Hari ini' : d.toDateString() === y.toDateString() ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};
// Centang pesan: satu abu-abu = terkirim, dua biru = sudah dilihat
const Ticks = ({ seen, pending }: { seen: boolean; pending?: boolean }) => pending ? (
  <span role="img" aria-label="Mengirim" title="Mengirim…" className="inline-flex text-white/60">
    <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden><circle cx="6" cy="6" r="4.5" /><path d="M6 3.5V6l1.8 1.1" /></svg>
  </span>
) : (
  <span role="img" aria-label={seen ? 'Dilihat' : 'Terkirim'} title={seen ? 'Dilihat' : 'Terkirim'} className={`inline-flex transition-colors duration-300 ${seen ? 'text-sky-300' : 'text-white/60'}`}>
    <svg viewBox="0 0 20 12" width="16" height="10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {seen ? (<><path d="M1.5 6.5l3.5 3.5L12 2.5" /><path d="M8 9.5l1 .8L18 2.5" /></>) : <path d="M5 6.5l3.5 3.5L15 2.5" />}
    </svg>
  </span>
);
const Wave = ({ className = 'bg-current', size = 'h-1 w-1' }: { className?: string; size?: string }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={`c-wave rounded-full ${size} ${className}`} style={{ animationDelay: `${i * 150}ms` }} />)}</span>
);
const Typing = ({ name }: { name?: string }) => (
  <span role="status" aria-label={name ? `${name} sedang mengetik` : 'Sedang mengetik'} className="inline-flex items-center gap-1.5 italic text-emerald-600 dark:text-emerald-400">mengetik<Wave /></span>
);
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const TONES = ['from-moss to-teal-600', 'from-sky-500 to-indigo-500', 'from-amber-400 to-orange-500', 'from-rose-400 to-pink-600', 'from-violet-500 to-fuchsia-500', 'from-teal-400 to-emerald-600'];
const toneOf = (name: string) => TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const Avatar = ({ name, online, size = 'md' }: { name: string; online?: boolean; size?: 'md' | 'lg' }) => (
  <span className="relative shrink-0">
    <span className={`grid place-items-center rounded-full bg-gradient-to-br font-semibold text-white shadow-sm ring-2 ring-white/60 dark:ring-white/10 ${toneOf(name)} ${size === 'lg' ? 'h-11 w-11 text-base' : 'h-10 w-10 text-sm'}`}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>
    {online !== undefined && (<>
      {online && <span aria-hidden className="c-ping absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400" />}
      <Dot online={online} className="absolute -bottom-0.5 -right-0.5" />
    </>)}
  </span>
);

export default function ChatHub() {
  const [data, setData] = useState<Data | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Msg | null>(null); // pesan yang sedang dibalas
  const [pick, setPick] = useState<string | null>(null); // id pesan yang pemilih reaksinya terbuka
  const [emojiOpen, setEmojiOpen] = useState(false); // pemilih emoji/stiker di kolom pesan
  const [uid, setUid] = useState(''); const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(''); const [addOpen, setAddOpen] = useState(false); const [atBottom, setAtBottom] = useState(true);
  const [tab, setTab] = useState<'all' | 'unread'>('all'); const [sendTick, setSendTick] = useState(0); // sendTick: memicu animasi ikon kirim
  const ta = useRef<HTMLTextAreaElement>(null);
  const [typing, setTypingMap] = useState<Record<string, boolean>>({}); // contactId -> lawan bicara sedang mengetik
  const tTimers = useRef<Record<string, any>>({}); const lastTy = useRef(0);
  const box = useRef<HTMLDivElement>(null); const stick = useRef(true); const activeRef = useRef<string | null>(null); const timer = useRef<any>(null);
  const dataRef = useRef<Data | null>(null);
  const [bg, setBg] = useState<Bg>({ id: 'default' }); const [bgOpen, setBgOpen] = useState(false); const bgBox = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(BG_LS) || 'null'); if (v && typeof v.id === 'string' && (v.id !== 'img' || typeof v.img === 'string')) setBg(v); } catch {} }, []);
  const pickBg = (b: Bg) => {
    setBg(b);
    try { if (b.id === 'default') localStorage.removeItem(BG_LS); else localStorage.setItem(BG_LS, JSON.stringify(b)); } catch { toast.error('Latar belakang tidak bisa disimpan di perangkat ini.'); }
  };
  async function uploadBg(f?: File | null) {
    if (!f) return; if (!f.type.startsWith('image/')) return toast.error('Pilih file gambar.');
    try { pickBg({ id: 'img', img: await shrink(f) }); setBgOpen(false); } catch { toast.error('Gambar tidak bisa dibaca.'); }
  }
  // Tutup panel latar bila klik di luar / tekan Escape
  useEffect(() => {
    if (!bgOpen) return;
    const down = (e: MouseEvent) => { if (!bgBox.current?.contains(e.target as Node)) setBgOpen(false); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setBgOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [bgOpen]);
  useEffect(() => { setBgOpen(false); }, [active]);
  useTick();
  activeRef.current = active; dataRef.current = data;
  // Klik alert chat membuka percakapan yang dimaksud (?c=<contactId>)
  // Dibuka sekali per klik (c + t). Sebelumnya efek ini ikut jalan setiap data teman dimuat ulang, sehingga setelah menekan
  // "Kembali" percakapan terbuka lagi sendiri begitu ada pesan baru atau polling 30 detik.
  const sp = useSearchParams(); const want = sp.get('c'); const stamp = sp.get('t'); const opened = useRef('');
  useEffect(() => {
    const k = want ? `${want}|${stamp || ''}` : '';
    const target = want === 'dev' ? data?.friends.find((f) => f.pinned)?.contactId : want; // ?c=dev membuka chat Developer
    if (target && k !== opened.current && data?.friends.some((f) => f.contactId === target)) { opened.current = k; setActive(target); }
  }, [want, stamp, data]);

  const load = useCallback(async () => {
    try { const r = await fetch('/api/chat/contacts', { cache: 'no-store' }); if (r.ok) setData(await r.json()); } catch {}
  }, []);
  const refresh = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(load, 250); }, [load]);
  // Indikator "mengetik": hilang sendiri bila 5 detik tidak ada sinyal baru
  const setTyping = useCallback((cid: string, on: boolean) => {
    clearTimeout(tTimers.current[cid]);
    const drop = () => setTypingMap((m) => { if (!m[cid]) return m; const n = { ...m }; delete n[cid]; return n; });
    if (on) { setTypingMap((m) => (m[cid] ? m : { ...m, [cid]: true })); tTimers.current[cid] = setTimeout(drop, 5000); } else drop();
  }, []);
  useEffect(() => () => { Object.values(tTimers.current).forEach(clearTimeout); }, []);
  // Tandai terbaca hanya bila tab benar-benar sedang dilihat. Sebelumnya pesan yang masuk saat tab tersembunyi langsung
  // ditandai terbaca, sehingga pengirim melihat centang biru padahal belum dibaca dan lencana belum dibaca hilang.
  const markSeen = useCallback((cid: string) => {
    if (document.hidden) return;
    setData((v) => v && (v.friends.some((f) => f.contactId === cid && f.unread) ? { ...v, friends: v.friends.map((f) => (f.contactId === cid ? { ...f, unread: 0 } : f)) } : v));
    fetch(`/api/chat/thread/${cid}`, json('PATCH')).catch(() => {});
  }, []);
  // Tambah pesan masuk. Gema pesan kita sendiri dari SSE menggantikan pesan 'mengirim' yang cocok (bukan menggandakan)
  const add = useCallback((m: Msg) => setMsgs((l) => {
    if (!l || l.some((x) => x.id === m.id)) return l;
    const k = m.from === dataRef.current?.me.id ? l.findIndex((x) => x.pending === 'sending' && x.text === m.text) : -1;
    if (k < 0) return [...l, m];
    const n = [...l]; n[k] = { ...m, cid: l[k].cid || l[k].id }; return n;
  }), []);
  // Muat ulang riwayat percakapan terbuka (setelah koneksi pulih), pesan yang belum terkirim tetap dipertahankan
  const reloadThread = useCallback(async (cid: string) => {
    try {
      const r = await fetch(`/api/chat/thread/${cid}`, { cache: 'no-store' }); if (!r.ok || cid !== activeRef.current) return;
      const d: Msg[] = await r.json();
      setMsgs((l) => { const keep = (l || []).filter((x) => x.pending && !d.some((y) => y.id === x.id)); return [...d.map((y) => { const old = l?.find((x) => x.id === y.id); return old?.cid ? { ...y, cid: old.cid } : y; }), ...keep]; });
    } catch {}
  }, []);

  useEffect(() => { load(); const stop = everyVisible(load, 30000); return () => { stop(); clearTimeout(timer.current); }; }, [load]);
  // NotifyCenter membaca ini: pesan dari percakapan yang sedang terbuka hanya diberi nada lembut
  useEffect(() => { if (active) document.body.dataset.chat = active; else delete document.body.dataset.chat; return () => { delete document.body.dataset.chat; }; }, [active]);

  // Buka percakapan: muat riwayat lalu tandai terbaca
  useEffect(() => {
    setReply(null); setPick(null); setEmojiOpen(false);
    if (!active) { setMsgs(null); return; }
    let off = false; setMsgs(null); stick.current = true;
    fetch(`/api/chat/thread/${active}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (!off) { setMsgs(d); markSeen(active); } }).catch(() => { if (!off) { setMsgs([]); toast.error('Gagal memuat chat.'); } });
    return () => { off = true; };
  }, [active, markSeen]);

  // Kejadian real-time dari koneksi SSE pribadi
  useEffect(() => {
    const h = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      try {
        if (d.startsWith('typing+')) { const x = JSON.parse(d.slice(7)); setTyping(x.contactId, !!x.on); }
        else if (d.startsWith('read+')) { const x = JSON.parse(d.slice(5)); setData((v) => v && { ...v, friends: v.friends.map((f) => (f.contactId === x.contactId ? { ...f, peerSeen: x.at } : f)) }); }
        else if (d.startsWith('dm+')) {
          const m: Msg = JSON.parse(d.slice(3)); const mineMsg = m.from === dataRef.current?.me.id; const viewing = m.contactId === activeRef.current;
          if (!mineMsg) setTyping(m.contactId, false);
          if (viewing) { add(m); if (!mineMsg) markSeen(m.contactId); }
          // Sidebar diperbarui langsung dari pesan ini (tanpa menunggu muat ulang seluruh daftar); muat ulang hanya bila temannya belum dikenal
          const known = !!dataRef.current?.friends.some((f) => f.contactId === m.contactId);
          if (known) setData((v) => v && { ...v, friends: v.friends.map((f) => (f.contactId === m.contactId ? { ...f, last: { text: preview(m.text), createdAt: m.createdAt, mine: mineMsg }, unread: mineMsg || (viewing && !document.hidden) ? f.unread : f.unread + 1 } : f)).sort(byLast) });
          else refresh();
        }
        else if (d.startsWith('dmx+')) { const x = JSON.parse(d.slice(4)); if (x.contactId === activeRef.current) setMsgs((l) => l && l.map((m) => (m.id === x.id ? { ...m, deleted: true, text: '', reacts: {} } : m))); refresh(); }
        else if (d.startsWith('dmr+')) { const x = JSON.parse(d.slice(4)); if (x.contactId === activeRef.current) setMsgs((l) => l && l.map((m) => (m.id === x.id ? { ...m, reacts: x.reacts } : m))); }
        else if (d.startsWith('contacts') || d.startsWith('seen') || d === 'pres') refresh();
      } catch {}
    };
    window.addEventListener(INBOX_EVENT, h); return () => window.removeEventListener(INBOX_EVENT, h);
  }, [add, markSeen, refresh, setTyping]);

  // Koneksi pulih / tab kembali dibuka setelah lama: muat ulang daftar dan percakapan agar tidak ada pesan yang terlewat
  useEffect(() => {
    const h = () => { load(); const a = activeRef.current; if (a) { reloadThread(a); markSeen(a); } };
    window.addEventListener(RESYNC_EVENT, h); return () => window.removeEventListener(RESYNC_EVENT, h);
  }, [load, reloadThread, markSeen]);
  // Tab kembali dilihat: pesan yang masuk saat tersembunyi baru ditandai terbaca sekarang
  useEffect(() => {
    const h = () => { const a = activeRef.current; if (!document.hidden && a && dataRef.current?.friends.some((f) => f.contactId === a && f.unread > 0)) markSeen(a); };
    document.addEventListener('visibilitychange', h); window.addEventListener('focus', h);
    return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('focus', h); };
  }, [markSeen]);

  // Teman yang dihapus saat percakapannya terbuka
  useEffect(() => { if (active && data && !data.friends.some((f) => f.contactId === active)) setActive(null); }, [data, active]);
  useLayoutEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs, active, typing[active || '']]);
  useEffect(() => { lastTy.current = 0; }, [active]);
  // Kolom pesan tumbuh sesuai isi (maksimal 8rem)
  useLayoutEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 128) + 'px'; } }, [text, active]);
  const toBottom = () => { const el = box.current; if (el) { stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); } };

  const friend = data?.friends.find((f) => f.contactId === active) || null;

  async function addFriend(e: FormEvent) {
    e.preventDefault(); const id = uid.trim(); if (!id || adding) return;
    setAdding(true);
    const r = await fetch('/api/chat/contacts', json('POST', { userId: id })).catch(() => null); const d = await r?.json().catch(() => ({}));
    setAdding(false);
    if (!r?.ok) return toast.error(d?.error || 'Gagal menambahkan teman.');
    setUid(''); toast.success(d.status === 'accepted' ? `Kamu sekarang berteman dengan ${d.name}.` : `Permintaan dikirim ke ${d.name}.`); load();
  }
  async function act(contactId: string, action: string, ok: string) {
    if (action === 'remove' && data?.friends.find((f) => f.contactId === contactId)?.pinned) return toast.error('Kontak Developer tidak bisa dihapus.');
    const r = await fetch('/api/chat/contacts', json('PATCH', { contactId, action })); const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.error || 'Gagal memproses.'); toast.success(ok); if (action === 'remove' && contactId === active) setActive(null); load();
  }
  // Kirim optimistis: pesan langsung tampil (jam kecil) dan kolom langsung kosong, lalu dikonfirmasi server.
  // Bila gagal, pesan tetap ada dengan tombol "Coba lagi" / "Hapus" (teks tidak hilang seperti sebelumnya).
  const markFailed = (id: string) => setMsgs((l) => l && l.map((x) => (x.id === id ? { ...x, pending: 'failed' } : x)));
  const post = useCallback(async (tmp: Msg) => {
    try {
      const r = await fetch(`/api/chat/thread/${tmp.contactId}`, json('POST', { text: tmp.text, replyTo: tmp.replyTo || undefined })); const d = await r.json().catch(() => ({}));
      if (r.ok) setMsgs((l) => l && (l.some((x) => x.id === d.id) ? l.filter((x) => x.id !== tmp.id) : l.map((x) => (x.id === tmp.id ? { ...d, cid: x.cid || x.id } : x))));
      else { markFailed(tmp.id); toast.error(d.error || 'Gagal mengirim pesan.'); }
    } catch { markFailed(tmp.id); toast.error('Koneksi bermasalah. Ketuk "Coba lagi" pada pesan.'); }
  }, []);
  function sendText(t: string) {
    if (!t || !active || !data) return;
    const tmp: Msg = { id: 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), contactId: active, from: data.me.id, to: friend?.userId || '', name: data.me.name, text: t, createdAt: new Date().toISOString(), replyTo: reply && !reply.pending ? reply.id : '', pending: 'sending' };
    stick.current = true; setReply(null); setEmojiOpen(false); lastTy.current = 0; setSendTick((n) => n + 1);
    setMsgs((l) => (l ? [...l, tmp] : l)); post(tmp);
  }
  function send(e?: FormEvent) { e?.preventDefault(); const t = text.trim(); if (!t) return; setText(''); sendText(t); }
  const sendSticker = (url: string) => sendText(stickerText(url));
  const insertEmoji = (e: string) => { // sisipkan emoji di posisi kursor
    const el = ta.current; const a = el?.selectionStart ?? text.length, b = el?.selectionEnd ?? text.length;
    const v = (text.slice(0, a) + e + text.slice(b)).slice(0, 1000); setText(v);
    requestAnimationFrame(() => { if (el) { el.focus(); const c = Math.min(a + e.length, v.length); el.setSelectionRange(c, c); } });
  };
  // Reaksi emoji pada pesan (menekan emoji yang sama lagi membatalkannya); optimistis, dikembalikan bila gagal
  const react = async (m: Msg, emoji: string) => {
    setPick(null); if (m.pending || m.deleted || !data) return; const me = data.me.id;
    const had = (m.reacts?.[emoji] || []).includes(me);
    const upd = (r: Record<string, string[]> | undefined, on: boolean) => { const o = { ...(r || {}) }; const set = new Set(o[emoji] || []); if (on) set.add(me); else set.delete(me); if (set.size) o[emoji] = [...set]; else delete o[emoji]; return o; };
    setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: upd(x.reacts, !had) } : x)));
    try {
      const r = await fetch(`/api/chat/thread/${m.contactId}`, json('PATCH', { id: m.id, emoji })); const d = await r.json().catch(() => ({}));
      if (r.ok && d.reacts) setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: d.reacts } : x))); else throw new Error(d.error || '');
    } catch (e: any) { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: upd(x.reacts, had) } : x))); toast.error(e?.message || 'Reaksi gagal dikirim.'); }
  };
  const byId = (id?: string) => (id ? msgs?.find((x) => x.id === id) : undefined);
  const retry = (m: Msg) => { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, pending: 'sending' } : x))); post({ ...m, pending: 'sending' }); };
  // Beri tahu lawan bicara bahwa kamu sedang mengetik (maksimal sekali per 2,5 detik); berhenti saat kolom dikosongkan
  const onType = (v: string) => {
    setText(v); if (!active) return; const now = Date.now();
    const ping = (on: boolean) => fetch('/api/chat/typing', json('POST', { contactId: active, typing: on })).catch(() => {});
    if (v.trim()) { if (now - lastTy.current > 2500) { lastTy.current = now; ping(true); } } else if (lastTy.current) { lastTy.current = 0; ping(false); }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Escape' && (reply || emojiOpen)) { setReply(null); setEmojiOpen(false); return; } if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  async function del(m: Msg) {
    if (m.pending) { setMsgs((l) => l && l.filter((x) => x.id !== m.id)); return; } // belum sampai ke server: cukup buang dari layar
    const r = await fetch(`/api/chat/thread/${m.contactId}`, json('DELETE', { id: m.id }));
    if (r.ok) { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, deleted: true, text: '' } : x))); refresh(); } else toast.error('Pesan tidak bisa dihapus.');
  }
  const copyId = () => { if (data) navigator.clipboard?.writeText(data.me.id).then(() => toast.success('ID kamu disalin.'), () => toast.error('Gagal menyalin.')); };

  const list = (data?.friends || []).filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()) && (tab === 'all' || f.unread > 0));
  const totalUnread = (data?.friends || []).reduce((n, f) => n + f.unread, 0);
  const onlineCount = (data?.friends || []).filter((f) => f.online).length;

  return (
    <div className="a-rise flex h-[calc(100dvh-13rem)] min-h-[26rem] overflow-hidden rounded-[2rem] border border-ink/10 bg-card shadow-xl shadow-ink/5 md:h-[calc(100dvh-14rem)] md:grid md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[23rem_minmax(0,1fr)]">
      {/* ===== Daftar teman ===== */}
      <aside className={`${active ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col border-ink/10 md:border-r`} aria-label="Daftar teman">
        <div className="space-y-3 border-b border-ink/10 bg-gradient-to-b from-moss/[0.08] to-transparent p-3.5 sm:p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-moss to-teal-600 text-white shadow-md shadow-moss/30"><FiMessageCircle size={20} /></span>
            <h1 className="min-w-0 flex-1 font-display text-xl font-semibold leading-tight">
              <span className="flex items-center gap-2"><span className="truncate">Chat</span>
                {totalUnread > 0 && <span key={totalUnread} className="a-pop grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white shadow-sm shadow-emerald-500/40">{totalUnread}</span>}
              </span>
              <span className="mt-0.5 block truncate text-xs font-normal text-ink/50">{data ? `${data.friends.length} teman · ${onlineCount} online` : 'Memuat…'}</span>
            </h1>
            <button onClick={() => setAddOpen((v) => !v)} aria-expanded={addOpen} aria-label="Tambah teman" title="Tambah teman" className={`grid h-10 w-10 place-items-center rounded-xl transition duration-200 active:scale-90 ${addOpen ? 'bg-moss text-white shadow-md shadow-moss/30' : 'bg-ink/5 hover:bg-moss/10 hover:text-moss'}`}><FiUserPlus size={18} className={`transition-transform duration-300 ${addOpen ? 'rotate-[360deg] scale-110' : ''}`} /></button>
          </div>

          {addOpen && (
            <div className="a-drop space-y-2 rounded-2xl border border-moss/15 bg-moss/[0.06] p-3 text-xs">
              <p className="text-ink/55">ID kamu (bagikan agar teman bisa menambahkanmu)</p>
              <button onClick={copyId} disabled={!data} className="flex w-full items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 font-mono text-[12px] shadow-sm transition hover:text-moss active:scale-[.98]"><span className="truncate">{data?.me.id || '…'}</span><FiCopy className="shrink-0" /></button>
              <form onSubmit={addFriend} className="flex gap-2">
                <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="Tempel ID pengguna…" aria-label="ID pengguna yang ingin ditambahkan" className="inp !py-2 font-mono text-sm" />
                <button disabled={adding || !uid.trim()} aria-label="Kirim permintaan teman" title="Kirim permintaan" className="btn grid w-11 shrink-0 place-items-center !px-0"><FiUserPlus size={18} /></button>
              </form>
            </div>
          )}

          <label className="relative block">
            <FiSearch aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari teman…" aria-label="Cari teman" className="w-full rounded-full border border-transparent bg-ink/5 py-2.5 pl-10 pr-4 text-base outline-none transition-all duration-300 placeholder:text-ink/40 focus:border-moss focus:bg-card focus:shadow-lg focus:shadow-moss/10 focus:ring-4 focus:ring-moss/15 sm:text-sm" />
          </label>

          <div role="tablist" aria-label="Filter percakapan" className="relative grid grid-cols-2 rounded-xl bg-ink/5 p-1 text-xs font-medium">
            <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-card shadow-sm transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${tab === 'unread' ? 'translate-x-full' : ''}`} />
            <button role="tab" aria-selected={tab === 'all'} onClick={() => setTab('all')} className={`relative z-[1] rounded-lg py-1.5 transition-colors ${tab === 'all' ? 'text-moss' : 'text-ink/55 hover:text-ink'}`}>Semua</button>
            <button role="tab" aria-selected={tab === 'unread'} onClick={() => setTab('unread')} className={`relative z-[1] flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition-colors ${tab === 'unread' ? 'text-moss' : 'text-ink/55 hover:text-ink'}`}>Belum dibaca{totalUnread > 0 && <span key={totalUnread} className="a-pop grid h-4 min-w-4 place-items-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">{totalUnread}</span>}</button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!!data?.incoming.length && (
            <section className="border-b border-ink/10 p-2"><h2 className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45"><span className="relative flex h-2 w-2"><span className="c-ping absolute inset-0 rounded-full bg-emerald-400" /><span className="relative h-2 w-2 rounded-full bg-emerald-500" /></span>Permintaan masuk</h2>
              {data.incoming.map((p, i) => (
                <div key={p.contactId} style={{ animationDelay: `${i * 50}ms` }} className="a-rise flex items-center gap-3 rounded-2xl bg-emerald-500/[0.07] p-2 ring-1 ring-emerald-500/20"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="flex items-center text-sm font-medium"><span className="truncate">{p.name}</span><UserBadge uid={p.userId} /></p><p className="text-xs text-ink/50">{ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'accept', `${p.name} sekarang temanmu.`)} aria-label={`Terima ${p.name}`} className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-moss to-teal-600 text-white shadow-md shadow-moss/25 transition hover:-translate-y-0.5 hover:brightness-110 active:scale-90"><FiCheck /></button>
                  <button onClick={() => act(p.contactId, 'decline', 'Permintaan ditolak.')} aria-label={`Tolak ${p.name}`} className="grid h-9 w-9 place-items-center rounded-xl border border-ink/15 bg-card transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"><FiX /></button>
                </div>
              ))}
            </section>
          )}

          <section className="p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Teman {data ? `(${data.friends.length})` : ''}</h2>
            {!data && <div className="space-y-3 p-2" aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-3"><span className="c-shimmer h-11 w-11 rounded-full" /><span className="flex-1 space-y-2"><span className="c-shimmer block h-3 w-1/2 rounded" /><span className="c-shimmer block h-2.5 w-3/4 rounded" /></span></div>)}</div>}
            {data && !data.friends.length && <div className="a-fade px-3 py-10 text-center"><span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-moss/10 text-moss"><FiUserPlus size={24} /></span><p className="text-sm text-ink/50">Belum ada teman. Ketuk <FiUserPlus className="inline -mt-0.5" /> lalu tempel ID pengguna untuk mulai chat.</p></div>}
            {data && !!data.friends.length && !list.length && <p className="a-fade px-3 py-8 text-center text-sm text-ink/45">{q.trim() ? <>Tidak ada teman bernama “{q}”.</> : 'Semua pesan sudah dibaca. 🎉'}</p>}
            {list.map((f, i) => (
              <button key={f.contactId} onClick={() => setActive(f.contactId)} aria-current={f.contactId === active} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} className={`a-rise relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 pl-3 text-left transition duration-200 active:scale-[.98] ${f.contactId === active ? 'bg-moss/10 shadow-sm' : 'hover:translate-x-0.5 hover:bg-ink/5'}`}>
                {f.contactId === active && <span aria-hidden className="a-fade absolute inset-y-3 left-0 w-1 rounded-r-full bg-moss" />}
                <Avatar name={f.name} online={f.pinned ? undefined : f.online} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2"><span className={`flex min-w-0 items-center gap-1.5 text-sm ${f.unread ? 'font-semibold' : 'font-medium'}`}><span className="truncate">{f.name}</span><UserBadge uid={f.userId} />{f.pinned && <span className="shrink-0 rounded-full bg-moss/15 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide text-moss">Resmi</span>}</span>{f.last && <span className={`shrink-0 text-[10px] ${f.unread ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-ink/40'}`}>{hm(f.last.createdAt)}</span>}</span>
                  <span className={`mt-0.5 flex items-center gap-1 text-xs ${f.unread ? 'text-ink/80' : 'text-ink/55'}`}>
                    <span className="min-w-0 flex-1 truncate">{typing[f.contactId] ? <Typing /> : f.last ? `${f.last.mine ? 'Kamu: ' : ''}${f.last.text}` : f.pinned ? 'Tanya, lapor bug, atau beri saran' : f.online ? 'Online' : 'Belum ada pesan'}</span>
                    {f.unread > 0 && <span key={f.unread} className="a-pop grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white shadow-sm shadow-emerald-500/40">{f.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
          </section>

          {!!data?.outgoing.length && (
            <section className="border-t border-ink/10 p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Menunggu persetujuan</h2>
              {data.outgoing.map((p) => (
                <div key={p.contactId} className="a-rise flex items-center gap-3 rounded-xl p-2"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="flex items-center text-sm font-medium"><span className="truncate">{p.name}</span><UserBadge uid={p.userId} /></p><p className="text-xs text-ink/50">Dikirim {ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'cancel', 'Permintaan dibatalkan.')} className="rounded-lg border border-ink/15 px-2.5 py-1.5 text-xs transition hover:bg-ink/5 active:scale-95">Batalkan</button>
                </div>
              ))}
            </section>
          )}
        </div>
      </aside>

      {/* ===== Percakapan (layar penuh di ponsel) ===== */}
      <section key={active || 'none'} className={`${active ? 'c-open fixed inset-0 z-[45] flex bg-card md:static md:z-auto' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`} aria-label="Percakapan">
        {!friend ? (
          <div className="c-wall relative grid flex-1 place-items-center overflow-hidden p-6 text-center text-ink/45">
            <span aria-hidden className="a-float pointer-events-none absolute -left-10 top-10 h-52 w-52 rounded-full bg-moss/10 blur-3xl" />
            <span aria-hidden className="a-float pointer-events-none absolute -right-10 bottom-10 h-60 w-60 rounded-full bg-sky-400/10 blur-3xl [animation-delay:-4s]" />
            <div className="a-rise relative">
              <span className="relative mx-auto mb-5 grid h-20 w-20 place-items-center">
                <span aria-hidden className="c-ring absolute inset-0 rounded-3xl bg-moss/25" />
                <span aria-hidden className="c-ring absolute inset-0 rounded-3xl bg-moss/25 [animation-delay:1.3s]" />
                <span className="a-float relative grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-moss to-teal-600 text-white shadow-xl shadow-moss/30"><FiMessageCircle size={32} /></span>
              </span>
              <p className="font-display text-lg font-semibold text-ink/80">Mulai mengobrol</p>
              <p className="mt-1 text-sm">Pilih teman di daftar untuk membuka percakapan.</p>
            </div>
          </div>
        ) : (
          <>
            <header className="relative z-[2] flex items-center gap-2 border-b border-ink/10 bg-card/80 px-2 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] shadow-sm backdrop-blur-xl sm:gap-3 sm:px-4 md:pt-2.5">
              <button onClick={() => setActive(null)} aria-label="Kembali ke daftar teman" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl transition hover:bg-ink/5 active:scale-90 md:hidden"><FiArrowLeft size={20} /></button>
              <Avatar name={friend.name} online={friend.pinned ? undefined : friend.online} size="lg" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold sm:text-base">{friend.name}<UserBadge uid={friend.userId} />{friend.pinned && <span className="ml-2 rounded-full bg-moss/15 px-2 py-px align-middle text-[10px] font-semibold uppercase tracking-wide text-moss">Resmi</span>}</p><p className="truncate text-xs">{friend.pinned ? <span className="text-ink/50">Pengembang TodoFlow · balasan bisa tertunda</span> : typing[friend.contactId] ? <Typing name={friend.name} /> : <Status online={friend.online} lastSeen={friend.lastSeen} />}</p></div>
              <div ref={bgBox} className="relative shrink-0">
                <button type="button" onClick={() => setBgOpen((v) => !v)} aria-expanded={bgOpen} aria-label="Ubah latar belakang chat" title="Latar belakang chat" className={`grid h-10 w-10 place-items-center rounded-xl transition active:scale-90 ${bgOpen ? 'bg-moss/10 text-moss' : 'text-ink/45 hover:bg-ink/5 hover:text-moss'}`}><FiImage size={17} /></button>
                {bgOpen && (
                  <div role="dialog" aria-label="Latar belakang chat" className="a-drop absolute right-0 top-full z-10 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl border border-ink/10 bg-card p-3 shadow-2xl shadow-black/20">
                    <p className="mb-2 text-xs font-semibold text-ink/60">Latar belakang chat</p>
                    <div className="grid grid-cols-4 gap-2">
                      <button type="button" onClick={() => pickBg({ id: 'default' })} aria-pressed={bg.id === 'default'} title="Bawaan" className={`grid h-12 place-items-center rounded-xl bg-ink/[0.05] text-[10px] font-medium text-ink/60 ring-2 transition active:scale-90 ${bg.id === 'default' ? 'ring-moss' : 'ring-transparent hover:ring-ink/20'}`}>Bawaan</button>
                      {BGS.map((b) => (
                        <button key={b.id} type="button" onClick={() => pickBg({ id: b.id })} aria-pressed={bg.id === b.id} aria-label={b.label} title={b.label} style={{ background: b.css }} className={`h-12 rounded-xl ring-2 ring-offset-1 ring-offset-card transition active:scale-90 ${bg.id === b.id ? 'ring-moss' : 'ring-transparent hover:ring-ink/20'}`} />
                      ))}
                    </div>
                    <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ink/20 py-2.5 text-xs font-medium text-ink/70 transition hover:border-moss hover:text-moss focus-within:ring-2 focus-within:ring-moss">
                      <FiUpload size={14} />Pakai gambar sendiri
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => { uploadBg(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                    <p className="mt-2 text-[11px] leading-snug text-ink/45">Tersimpan di perangkat ini saja, tidak terlihat oleh temanmu.</p>
                  </div>
                )}
              </div>
              {friend.pinned ? (
                <span title="Kontak Developer permanen dan tidak bisa dihapus" aria-label="Kontak permanen" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink/35"><FiLock size={16} /></span>
              ) : <button onClick={() => { if (confirm(`Hapus ${friend.name} dari teman? Riwayat chat kalian juga dihapus.`)) act(friend.contactId, 'remove', 'Teman dihapus.'); }} aria-label="Hapus teman" title="Hapus teman" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink/40 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"><FiUserMinus size={17} /></button>}
            </header>

            <div className={`relative min-h-0 flex-1 overflow-hidden ${bgCss(bg) ? '' : 'c-wall bg-ink/[0.025]'}`} style={bgCss(bg) ? { background: bgCss(bg) } : undefined}>
              {!bgCss(bg) && <>
                <span aria-hidden className="a-float pointer-events-none absolute -left-10 top-10 h-48 w-48 rounded-full bg-moss/10 blur-3xl" />
                <span aria-hidden className="a-float pointer-events-none absolute -right-10 bottom-10 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl [animation-delay:-4s]" />
              </>}
              {bg.id === 'img' && <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/15" />}
              <div ref={box} onScroll={(e) => { const el = e.currentTarget; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80; stick.current = near; setAtBottom(near); }} className="relative z-[1] h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" role="log" aria-live="polite">
                {msgs === null && <div className="space-y-3 py-2" aria-label="Memuat pesan">{['w-40', 'ml-auto w-56', 'w-32', 'ml-auto w-44', 'w-52'].map((w, i) => <div key={i} className={`c-shimmer h-10 rounded-2xl ${w}`} />)}</div>}
                {msgs?.length === 0 && <p className="a-rise mx-auto my-10 max-w-[16rem] rounded-2xl bg-card px-4 py-3 text-center text-sm text-ink/55 shadow-sm ring-1 ring-ink/10">👋 Belum ada pesan. Sapa {friend.name.split(/\s+/)[0]}!</p>}
                {msgs?.map((m, i) => {
                  const mine = m.from === data!.me.id; const prev = msgs[i - 1]; const next = msgs[i + 1];
                  const seen = mine && !!friend.peerSeen && m.createdAt <= friend.peerSeen; // lawan bicara membuka chat setelah pesan ini terkirim
                  const lastMine = mine && !msgs.slice(i + 1).some((x) => x.from === data!.me.id);
                  const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
                  const head = newDay || prev.from !== m.from || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60000;
                  const tail = !next || next.from !== m.from || new Date(next.createdAt).toDateString() !== new Date(m.createdAt).toDateString() || Date.parse(next.createdAt) - Date.parse(m.createdAt) > 5 * 60000;
                  return (
                    <div key={m.cid || m.id}>
                      {newDay && <p className="a-fade my-4 flex justify-center"><span className="rounded-full bg-card/90 px-3.5 py-1 text-[11px] font-medium text-ink/55 shadow-sm ring-1 ring-ink/10 backdrop-blur">{day(m.createdAt)}</span></p>}
                      <div className={`group ${mine ? 'c-msg-r justify-end' : 'c-msg-l justify-start'} flex ${head ? 'mt-3' : 'mt-0.5'}`}>
                        <div className={`flex min-w-0 max-w-[86%] flex-col sm:max-w-[72%] ${mine ? 'items-end' : 'items-start'}`}>
                          <div id={'m-' + m.id} className={`relative ${pick === m.id || pick === 'more:' + m.id ? 'z-20' : ''} flex min-w-0 max-w-full items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
                            {m.deleted ? (
                              <div key="gone" className="c-gone flow-root min-w-0 rounded-[1.25rem] border border-dashed border-ink/20 bg-ink/[0.03] px-3.5 py-2 text-sm italic text-ink/45">
                                <span className="inline-flex items-center gap-1.5 [overflow-wrap:anywhere]"><FiSlash size={13} className="shrink-0" />{mine ? 'Kamu menghapus pesan ini' : 'Pesan ini telah dihapus'}</span>
                                <span className="float-right ml-3 mt-2 text-[10px] not-italic leading-none text-ink/40">{hm(m.createdAt)}</span>
                              </div>
                            ) : (<>
                              {(() => { const stk = stickerOf(m.text); const q = byId(m.replyTo); return (
                              <div className={`min-w-0 ${stk ? '' : `flow-root rounded-[1.25rem] px-3.5 py-2 text-sm transition-shadow duration-200 hover:shadow-md ${mine ? 'bg-gradient-to-br from-moss to-moss/85 text-white shadow-md shadow-moss/20' : 'bg-card shadow-sm ring-1 ring-ink/10'} ${tail ? (mine ? 'rounded-br-md' : 'rounded-bl-md') : ''}`} ${m.pending === 'sending' ? 'opacity-80' : ''}`}>
                                {m.replyTo && (
                                  <button type="button" onClick={() => { const el = document.getElementById('m-' + m.replyTo); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className={`mb-1.5 block w-full max-w-[16rem] truncate rounded-lg border-l-2 px-2 py-1 text-left text-xs ${mine && !stk ? 'border-white/60 bg-white/15 text-white/85' : 'border-moss bg-ink/5 text-ink/60'}`}>
                                    {q && !q.deleted ? <><b className="font-medium">{q.from === data?.me.id ? 'Kamu' : q.name}</b> · {preview(q.text)}</> : 'Pesan sebelumnya'}
                                  </button>
                                )}
                                {stk
                                  // eslint-disable-next-line @next/next/no-img-element
                                  ? <img src={stk} alt="Stiker" loading="lazy" referrerPolicy="no-referrer" className="max-h-40 w-auto max-w-[10rem] object-contain" />
                                  : <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>}
                                <span className={`${stk ? 'block text-right' : 'float-right ml-3 mt-2'} inline-flex items-center gap-1 text-[10px] leading-none ${mine && !stk ? 'text-white/70' : 'text-ink/45'}`}>{hm(m.createdAt)}{mine && <Ticks seen={seen} pending={!!m.pending} />}</span>
                              </div>); })()}
                              {!m.pending && (<>
                                <button onClick={() => { setReply(m); ta.current?.focus(); }} aria-label="Balas pesan" title="Balas" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"><FiCornerUpLeft size={13} /></button>
                                <button onClick={() => setPick(pick === m.id ? null : m.id)} aria-label="Beri reaksi" title="Reaksi" aria-expanded={pick === m.id} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"><FiSmile size={13} /></button>
                              </>)}
                              {pick === m.id && (
                                <div className={`absolute top-9 z-20 ${mine ? 'right-0' : 'left-0'}`}>
                                  <div className="a-pop mb-1 flex gap-0.5 rounded-full border border-ink/10 bg-card px-1.5 py-1 shadow-lg">
                                    {QUICK.map((e) => <button key={e} onClick={() => react(m, e)} className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:scale-125 hover:bg-ink/5 active:scale-95">{e}</button>)}
                                    <button onClick={() => setPick('more:' + m.id)} aria-label="Emoji lainnya" className="grid h-8 w-8 place-items-center rounded-full text-ink/50 hover:bg-ink/5"><FiChevronDown size={16} /></button>
                                  </div>
                                </div>
                              )}
                              {pick === 'more:' + m.id && (
                                <div className={`absolute top-9 z-20 ${mine ? 'right-0' : 'left-0'}`}><EmojiPicker mode="react" onEmoji={(e) => react(m, e)} onClose={() => setPick(null)} /></div>
                              )}
                              {mine && m.pending !== 'sending' && <button onClick={() => del(m)} aria-label="Hapus pesan" title="Hapus" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"><FiTrash2 size={13} /></button>}
                            </>)}
                          </div>
                          {!m.deleted && m.reacts && Object.keys(m.reacts).length > 0 && (
                            <div className={`mt-1 flex flex-wrap gap-1 ${mine ? 'justify-end' : ''}`}>
                              {Object.entries(m.reacts).map(([e, us]) => { const on = !!data && us.includes(data.me.id); return (
                                <button key={e} onClick={() => react(m, e)} aria-pressed={on} title={us.map((u) => (u === data?.me.id ? 'Kamu' : friend?.userId === u ? friend.name : 'Anggota')).join(', ')} className={`a-pop flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 transition active:scale-90 ${on ? 'bg-moss/15 text-moss ring-moss/40' : 'bg-card ring-ink/10 hover:bg-ink/10'}`}>{e}<span className="font-mono">{us.length}</span></button>); })}
                            </div>
                          )}
                          {m.pending === 'failed' && (
                            <span role="alert" className="a-shake flex items-center gap-2 px-1 pt-0.5 text-[11px] font-medium text-rose-500">Gagal terkirim
                              <button type="button" onClick={() => retry(m)} className="underline underline-offset-2 hover:text-rose-600">Coba lagi</button>
                            </span>
                          )}
                          {lastMine && seen && !m.pending && !m.deleted && <span className="a-fade px-1 pt-0.5 text-[10px] font-medium text-sky-500">Dilihat</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {msgs && typing[friend.contactId] && (
                  <div className="a-rise mt-3 flex justify-start">
                    <span role="status" aria-label={`${friend.name} sedang mengetik`} className="inline-flex items-center rounded-2xl rounded-bl-md bg-card px-4 py-3 shadow-sm ring-1 ring-ink/10"><Wave className="bg-ink/50" size="h-1.5 w-1.5" /></span>
                  </div>
                )}
              </div>
              {!atBottom && (
                <button onClick={toBottom} aria-label="Ke pesan terbaru" className="a-pop absolute bottom-3 right-3 z-[2] grid h-10 w-10 place-items-center rounded-full bg-card text-ink/70 shadow-lg ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:text-moss active:scale-90 sm:right-5"><FiChevronDown size={20} /></button>
              )}
            </div>

            {reply && (
              <div className="a-rise relative z-30 flex items-center gap-2 border-t border-ink/10 bg-ink/[0.03] px-3 py-2 text-xs text-ink/60">
                <FiCornerUpLeft size={13} className="shrink-0 text-moss" />
                <span className="min-w-0 flex-1 truncate">Membalas <b className="font-medium text-ink/80">{reply.from === data?.me.id ? 'dirimu' : reply.name}</b> · {preview(reply.text)}</span>
                <button onClick={() => setReply(null)} aria-label="Batalkan balasan" className="grid h-6 w-6 place-items-center rounded-md hover:bg-ink/10"><FiX size={13} /></button>
              </div>
            )}
            <form onSubmit={send} className="relative z-30 bg-card px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-3 md:pb-3">
              {text.length > 800 && <span className={`a-fade absolute right-6 top-0 -translate-y-0.5 text-[10px] font-medium ${text.length >= 1000 ? 'text-rose-500' : 'text-ink/40'}`}>{text.length}/1000</span>}
              <div className="flex items-end gap-1 rounded-[1.75rem] border border-ink/10 bg-ink/[0.04] p-1.5 pl-1.5 transition-all duration-300 focus-within:border-moss focus-within:bg-card focus-within:shadow-lg focus-within:shadow-moss/10 focus-within:ring-4 focus-within:ring-moss/15">
                <button type="button" data-emoji-toggle onClick={() => setEmojiOpen((o) => !o)} aria-label="Emoji dan stiker" aria-expanded={emojiOpen} title="Emoji & stiker" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-ink/5 ${emojiOpen ? 'text-moss' : 'text-ink/45'}`}><FiSmile size={20} /></button>
                {emojiOpen && <div className="absolute bottom-full left-2 mb-2"><EmojiPicker onEmoji={insertEmoji} onSticker={sendSticker} onClose={() => setEmojiOpen(false)} /></div>}
                <textarea ref={ta} value={text} onChange={(e) => onType(e.target.value)} onKeyDown={onKey} rows={1} maxLength={1000} placeholder="Tulis pesan…" aria-label="Tulis pesan (Enter kirim, Shift+Enter baris baru)"
                  className="ml-1 max-h-32 min-h-[2.5rem] min-w-0 flex-1 resize-none bg-transparent py-2 text-base leading-snug outline-none placeholder:text-ink/40 sm:text-sm" />
                <button type="submit" disabled={!text.trim()} aria-label="Kirim" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-moss to-teal-600 text-white shadow-lg shadow-moss/30 transition duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-90 disabled:translate-y-0 disabled:from-ink/10 disabled:to-ink/10 disabled:text-ink/30 disabled:shadow-none"><FiSend key={sendTick} size={18} className={`${sendTick ? 'c-fly' : ''} -translate-x-px translate-y-px`} /></button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}