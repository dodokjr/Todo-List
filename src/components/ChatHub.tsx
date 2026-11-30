'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiCheck, FiChevronDown, FiCopy, FiMessageCircle, FiSearch, FiSend, FiTrash2, FiUserMinus, FiUserPlus, FiX } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { Dot, Status, useTick } from './Presence';
import { INBOX_EVENT } from './PresenceBeacon';
import { everyVisible } from '@/lib/visible';

type Friend = { contactId: string; userId: string; name: string; online: boolean; lastSeen: string; peerSeen?: string; unread: number; last: { text: string; createdAt: string; mine: boolean } | null };
type Pend = { contactId: string; userId: string; name: string; createdAt: string };
type Data = { me: { id: string; name: string }; friends: Friend[]; incoming: Pend[]; outgoing: Pend[] };
type Msg = { id: string; contactId: string; from: string; to: string; name: string; text: string; createdAt: string };

const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Hari ini' : d.toDateString() === y.toDateString() ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};
// Centang pesan: satu abu-abu = terkirim, dua biru = sudah dilihat
const Ticks = ({ seen }: { seen: boolean }) => (
  <span role="img" aria-label={seen ? 'Dilihat' : 'Terkirim'} title={seen ? 'Dilihat' : 'Terkirim'} className={`inline-flex transition-colors duration-300 ${seen ? 'text-sky-300' : 'text-white/60'}`}>
    <svg viewBox="0 0 20 12" width="16" height="10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {seen ? (<><path d="M1.5 6.5l3.5 3.5L12 2.5" /><path d="M8 9.5l1 .8L18 2.5" /></>) : <path d="M5 6.5l3.5 3.5L15 2.5" />}
    </svg>
  </span>
);
const Typing = ({ name }: { name?: string }) => (
  <span role="status" aria-label={name ? `${name} sedang mengetik` : 'Sedang mengetik'} className="inline-flex items-center gap-1.5 italic text-emerald-600 dark:text-emerald-400">
    mengetik<span className="inline-flex gap-0.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="h-1 w-1 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 150}ms` }} />)}</span>
  </span>
);
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const TONES = ['bg-moss', 'bg-sky-500', 'bg-amber-500', 'bg-rose-500', 'bg-violet-500', 'bg-teal-500'];
const toneOf = (name: string) => TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const Avatar = ({ name, online, size = 'md' }: { name: string; online?: boolean; size?: 'md' | 'lg' }) => (
  <span className="relative shrink-0">
    <span className={`grid place-items-center rounded-full font-semibold text-white ${toneOf(name)} ${size === 'lg' ? 'h-11 w-11 text-base' : 'h-10 w-10 text-sm'}`}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>
    {online !== undefined && <Dot online={online} className="absolute -bottom-0.5 -right-0.5" />}
  </span>
);

export default function ChatHub() {
  const [data, setData] = useState<Data | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState(''); const [sending, setSending] = useState(false);
  const [uid, setUid] = useState(''); const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(''); const [addOpen, setAddOpen] = useState(false); const [atBottom, setAtBottom] = useState(true);
  const ta = useRef<HTMLTextAreaElement>(null);
  const [typing, setTypingMap] = useState<Record<string, boolean>>({}); // contactId -> lawan bicara sedang mengetik
  const tTimers = useRef<Record<string, any>>({}); const lastTy = useRef(0);
  const box = useRef<HTMLDivElement>(null); const stick = useRef(true); const activeRef = useRef<string | null>(null); const timer = useRef<any>(null);
  useTick();
  activeRef.current = active;
  // Klik alert chat membuka percakapan yang dimaksud (?c=<contactId>)
  const sp = useSearchParams(); const want = sp.get('c'); const stamp = sp.get('t');
  useEffect(() => { if (want && data?.friends.some((f) => f.contactId === want)) setActive(want); }, [want, stamp, data]);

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
  const markSeen = useCallback((cid: string) => { fetch(`/api/chat/thread/${cid}`, json('PATCH')).catch(() => {}); }, []);
  const add = useCallback((m: Msg) => setMsgs((l) => (l && !l.some((x) => x.id === m.id) ? [...l, m] : l)), []);

  useEffect(() => { load(); const stop = everyVisible(load, 30000); return () => { stop(); clearTimeout(timer.current); }; }, [load]);
  // NotifyCenter membaca ini: pesan dari percakapan yang sedang terbuka hanya diberi nada lembut
  useEffect(() => { if (active) document.body.dataset.chat = active; else delete document.body.dataset.chat; return () => { delete document.body.dataset.chat; }; }, [active]);

  // Buka percakapan: muat riwayat lalu tandai terbaca
  useEffect(() => {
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
        else if (d.startsWith('dm+')) { const m: Msg = JSON.parse(d.slice(3)); if (data && m.from !== data.me.id) setTyping(m.contactId, false); if (m.contactId === activeRef.current) { add(m); if (!data || m.from !== data.me.id) markSeen(m.contactId); } refresh(); }
        else if (d.startsWith('dmx+')) { const x = JSON.parse(d.slice(4)); if (x.contactId === activeRef.current) setMsgs((l) => l && l.filter((m) => m.id !== x.id)); refresh(); }
        else if (d.startsWith('contacts') || d.startsWith('seen') || d === 'pres') refresh();
      } catch {}
    };
    window.addEventListener(INBOX_EVENT, h); return () => window.removeEventListener(INBOX_EVENT, h);
  }, [add, markSeen, refresh, data, setTyping]);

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
    const r = await fetch('/api/chat/contacts', json('PATCH', { contactId, action })); const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.error || 'Gagal memproses.'); toast.success(ok); if (action === 'remove' && contactId === active) setActive(null); load();
  }
  async function send(e?: FormEvent) {
    e?.preventDefault(); const t = text.trim(); if (!t || sending || !active) return;
    setSending(true); stick.current = true;
    try {
      const r = await fetch(`/api/chat/thread/${active}`, json('POST', { text: t })); const d = await r.json().catch(() => ({}));
      if (r.ok) { add(d); setText(''); lastTy.current = 0; } else toast.error(d.error || 'Gagal mengirim pesan.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setSending(false);
  }
  // Beri tahu lawan bicara bahwa kamu sedang mengetik (maksimal sekali per 2,5 detik); berhenti saat kolom dikosongkan
  const onType = (v: string) => {
    setText(v); if (!active) return; const now = Date.now();
    const ping = (on: boolean) => fetch('/api/chat/typing', json('POST', { contactId: active, typing: on })).catch(() => {});
    if (v.trim()) { if (now - lastTy.current > 2500) { lastTy.current = now; ping(true); } } else if (lastTy.current) { lastTy.current = 0; ping(false); }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  async function del(m: Msg) {
    const r = await fetch(`/api/chat/thread/${m.contactId}`, json('DELETE', { id: m.id }));
    if (r.ok) setMsgs((l) => l && l.filter((x) => x.id !== m.id)); else toast.error('Pesan tidak bisa dihapus.');
  }
  const copyId = () => { if (data) navigator.clipboard?.writeText(data.me.id).then(() => toast.success('ID kamu disalin.'), () => toast.error('Gagal menyalin.')); };

  const list = (data?.friends || []).filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
  const totalUnread = (data?.friends || []).reduce((n, f) => n + f.unread, 0);

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-[26rem] overflow-hidden rounded-3xl border border-ink/10 bg-card shadow-sm md:h-[calc(100dvh-10.5rem)] md:grid md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)]">
      {/* ===== Daftar teman ===== */}
      <aside className={`${active ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col border-ink/10 md:border-r`} aria-label="Daftar teman">
        <div className="space-y-3 border-b border-ink/10 p-3.5 sm:p-4">
          <div className="flex items-center gap-2">
            <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-xl font-semibold"><FiMessageCircle className="shrink-0 text-moss" /><span className="truncate">Chat</span>
              {totalUnread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white">{totalUnread}</span>}
            </h1>
            <button onClick={() => setAddOpen((v) => !v)} aria-expanded={addOpen} aria-label="Tambah teman" title="Tambah teman" className={`grid h-9 w-9 place-items-center rounded-xl transition ${addOpen ? 'bg-moss text-white' : 'bg-ink/5 hover:bg-moss/10 hover:text-moss'}`}><FiUserPlus size={17} /></button>
          </div>

          {addOpen && (
            <div className="a-rise space-y-2 rounded-2xl bg-ink/5 p-3 text-xs">
              <p className="text-ink/55">ID kamu (bagikan agar teman bisa menambahkanmu)</p>
              <button onClick={copyId} disabled={!data} className="flex w-full items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 font-mono text-[12px] transition hover:text-moss"><span className="truncate">{data?.me.id || '…'}</span><FiCopy className="shrink-0" /></button>
              <form onSubmit={addFriend} className="flex gap-2">
                <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="Tempel ID pengguna…" aria-label="ID pengguna yang ingin ditambahkan" className="inp !py-2 font-mono text-sm" />
                <button disabled={adding || !uid.trim()} aria-label="Kirim permintaan teman" title="Kirim permintaan" className="btn grid w-11 shrink-0 place-items-center !px-0"><FiUserPlus size={18} /></button>
              </form>
            </div>
          )}

          <label className="relative block">
            <FiSearch aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari teman…" aria-label="Cari teman" className="w-full rounded-xl border border-transparent bg-ink/5 py-2 pl-9 pr-3 text-base outline-none transition placeholder:text-ink/40 focus:border-moss focus:bg-card focus:ring-4 focus:ring-moss/15 sm:text-sm" />
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!!data?.incoming.length && (
            <section className="border-b border-ink/10 p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Permintaan masuk</h2>
              {data.incoming.map((p) => (
                <div key={p.contactId} className="a-rise flex items-center gap-3 rounded-xl p-2"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-ink/50">{ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'accept', `${p.name} sekarang temanmu.`)} aria-label={`Terima ${p.name}`} className="grid h-9 w-9 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 active:scale-90"><FiCheck /></button>
                  <button onClick={() => act(p.contactId, 'decline', 'Permintaan ditolak.')} aria-label={`Tolak ${p.name}`} className="grid h-9 w-9 place-items-center rounded-xl border border-ink/15 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"><FiX /></button>
                </div>
              ))}
            </section>
          )}

          <section className="p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Teman {data ? `(${data.friends.length})` : ''}</h2>
            {!data && <div className="space-y-2 p-2" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="flex animate-pulse items-center gap-3"><span className="h-10 w-10 rounded-full bg-ink/10" /><span className="flex-1 space-y-1.5"><span className="block h-3 w-1/2 rounded bg-ink/10" /><span className="block h-2.5 w-3/4 rounded bg-ink/5" /></span></div>)}</div>}
            {data && !data.friends.length && <p className="px-3 py-8 text-center text-sm text-ink/45">Belum ada teman. Ketuk <FiUserPlus className="inline -mt-0.5" /> lalu tempel ID pengguna untuk mulai chat.</p>}
            {data && !!data.friends.length && !list.length && <p className="px-3 py-8 text-center text-sm text-ink/45">Tidak ada teman bernama “{q}”.</p>}
            {list.map((f) => (
              <button key={f.contactId} onClick={() => setActive(f.contactId)} aria-current={f.contactId === active} className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition active:scale-[.99] ${f.contactId === active ? 'bg-moss/10' : 'hover:bg-ink/5'}`}>
                <Avatar name={f.name} online={f.online} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2"><span className={`truncate text-sm ${f.unread ? 'font-semibold' : 'font-medium'}`}>{f.name}</span>{f.last && <span className={`shrink-0 text-[10px] ${f.unread ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-ink/40'}`}>{hm(f.last.createdAt)}</span>}</span>
                  <span className={`mt-0.5 flex items-center gap-1 text-xs ${f.unread ? 'text-ink/80' : 'text-ink/55'}`}>
                    <span className="min-w-0 flex-1 truncate">{typing[f.contactId] ? <Typing /> : f.last ? `${f.last.mine ? 'Kamu: ' : ''}${f.last.text}` : f.online ? 'Online' : 'Belum ada pesan'}</span>
                    {f.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white">{f.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
          </section>

          {!!data?.outgoing.length && (
            <section className="border-t border-ink/10 p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Menunggu persetujuan</h2>
              {data.outgoing.map((p) => (
                <div key={p.contactId} className="flex items-center gap-3 rounded-xl p-2"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-ink/50">Dikirim {ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'cancel', 'Permintaan dibatalkan.')} className="rounded-lg border border-ink/15 px-2.5 py-1.5 text-xs transition hover:bg-ink/5">Batalkan</button>
                </div>
              ))}
            </section>
          )}
        </div>
      </aside>

      {/* ===== Percakapan (layar penuh di ponsel) ===== */}
      <section className={`${active ? 'fixed inset-0 z-[45] flex bg-card md:static md:z-auto' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`} aria-label="Percakapan">
        {!friend ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-ink/45"><div><span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-moss/10 text-moss"><FiMessageCircle size={28} /></span><p className="font-medium text-ink/70">Mulai mengobrol</p><p className="mt-1 text-sm">Pilih teman di daftar untuk membuka percakapan.</p></div></div>
        ) : (
          <>
            <header className="flex items-center gap-2 border-b border-ink/10 bg-card px-2 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:gap-3 sm:px-4 md:pt-2.5">
              <button onClick={() => setActive(null)} aria-label="Kembali ke daftar teman" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl transition hover:bg-ink/5 active:scale-90 md:hidden"><FiArrowLeft size={20} /></button>
              <Avatar name={friend.name} online={friend.online} size="lg" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold sm:text-base">{friend.name}</p><p className="truncate text-xs">{typing[friend.contactId] ? <Typing name={friend.name} /> : <Status online={friend.online} lastSeen={friend.lastSeen} />}</p></div>
              <button onClick={() => { if (confirm(`Hapus ${friend.name} dari teman? Riwayat chat kalian juga dihapus.`)) act(friend.contactId, 'remove', 'Teman dihapus.'); }} aria-label="Hapus teman" title="Hapus teman" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink/40 transition hover:bg-rose-500/10 hover:text-rose-500"><FiUserMinus size={17} /></button>
            </header>

            <div className="relative min-h-0 flex-1 bg-ink/[0.03]">
              <div ref={box} onScroll={(e) => { const el = e.currentTarget; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80; stick.current = near; setAtBottom(near); }} className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" role="log" aria-live="polite">
                {msgs === null && <p className="py-10 text-center text-sm text-ink/45">Memuat pesan…</p>}
                {msgs?.length === 0 && <p className="mx-auto my-10 max-w-[16rem] rounded-2xl bg-card px-4 py-3 text-center text-sm text-ink/55 ring-1 ring-ink/10">Belum ada pesan. Sapa {friend.name.split(/\s+/)[0]}!</p>}
                {msgs?.map((m, i) => {
                  const mine = m.from === data!.me.id; const prev = msgs[i - 1]; const next = msgs[i + 1];
                  const seen = mine && !!friend.peerSeen && m.createdAt <= friend.peerSeen; // lawan bicara membuka chat setelah pesan ini terkirim
                  const lastMine = mine && !msgs.slice(i + 1).some((x) => x.from === data!.me.id);
                  const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
                  const head = newDay || prev.from !== m.from || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60000;
                  const tail = !next || next.from !== m.from || new Date(next.createdAt).toDateString() !== new Date(m.createdAt).toDateString() || Date.parse(next.createdAt) - Date.parse(m.createdAt) > 5 * 60000;
                  return (
                    <div key={m.id}>
                      {newDay && <p className="my-3 flex justify-center"><span className="rounded-full bg-card px-3 py-1 text-[11px] font-medium text-ink/55 shadow-sm ring-1 ring-ink/10">{day(m.createdAt)}</span></p>}
                      <div className={`group a-rise flex ${mine ? 'justify-end' : 'justify-start'} ${head ? 'mt-3' : 'mt-0.5'}`}>
                        <div className={`flex min-w-0 max-w-[86%] flex-col sm:max-w-[72%] ${mine ? 'items-end' : 'items-start'}`}>
                          <div className={`flex min-w-0 max-w-full items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
                            <div className={`flow-root min-w-0 rounded-2xl px-3 py-1.5 text-sm shadow-sm ${mine ? 'bg-moss text-white' : 'bg-card ring-1 ring-ink/10'} ${tail ? (mine ? 'rounded-br-md' : 'rounded-bl-md') : ''}`}>
                              <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>
                              <span className={`float-right ml-3 mt-2 inline-flex items-center gap-1 text-[10px] leading-none ${mine ? 'text-white/70' : 'text-ink/45'}`}>{hm(m.createdAt)}{mine && <Ticks seen={seen} />}</span>
                            </div>
                            {mine && <button onClick={() => del(m)} aria-label="Hapus pesan" title="Hapus" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"><FiTrash2 size={13} /></button>}
                          </div>
                          {lastMine && seen && <span className="px-1 pt-0.5 text-[10px] font-medium text-sky-500">Dilihat</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {msgs && typing[friend.contactId] && (
                  <div className="a-rise mt-3 flex justify-start">
                    <span role="status" aria-label={`${friend.name} sedang mengetik`} className="inline-flex items-center gap-1 rounded-2xl rounded-bl-md bg-card px-4 py-3 shadow-sm ring-1 ring-ink/10">
                      {[0, 1, 2].map((i) => <span key={i} aria-hidden className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink/45" style={{ animationDelay: `${i * 150}ms` }} />)}
                    </span>
                  </div>
                )}
              </div>
              {!atBottom && (
                <button onClick={toBottom} aria-label="Ke pesan terbaru" className="a-rise absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-card text-ink/70 shadow-lg ring-1 ring-ink/10 transition hover:text-moss active:scale-90 sm:right-5"><FiChevronDown size={20} /></button>
              )}
            </div>

            <form onSubmit={send} className="flex items-end gap-2 border-t border-ink/10 bg-card p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3 md:pb-3">
              <textarea ref={ta} value={text} onChange={(e) => onType(e.target.value)} onKeyDown={onKey} rows={1} maxLength={1000} placeholder="Tulis pesan…" aria-label="Tulis pesan (Enter kirim, Shift+Enter baris baru)"
                className="max-h-32 min-h-[2.75rem] min-w-0 flex-1 resize-none rounded-2xl border border-ink/10 bg-ink/5 px-4 py-2.5 text-base leading-snug outline-none transition placeholder:text-ink/40 focus:border-moss focus:bg-card focus:ring-4 focus:ring-moss/15 sm:text-sm" />
              <button type="submit" disabled={sending || !text.trim()} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-moss text-white shadow-md shadow-moss/30 transition hover:brightness-110 active:scale-90 disabled:opacity-40 disabled:shadow-none"><FiSend size={18} /></button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
