'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FiArrowLeft, FiCheck, FiCopy, FiMessageCircle, FiSend, FiTrash2, FiUserMinus, FiUserPlus, FiX } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { Dot, Status, useTick } from './Presence';
import { INBOX_EVENT } from './PresenceBeacon';

type Friend = { contactId: string; userId: string; name: string; online: boolean; lastSeen: string; unread: number; last: { text: string; createdAt: string; mine: boolean } | null };
type Pend = { contactId: string; userId: string; name: string; createdAt: string };
type Data = { me: { id: string; name: string }; friends: Friend[]; incoming: Pend[]; outgoing: Pend[] };
type Msg = { id: string; contactId: string; from: string; to: string; name: string; text: string; createdAt: string };

const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Hari ini' : d.toDateString() === y.toDateString() ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const Avatar = ({ name, online }: { name: string; online?: boolean }) => (
  <span className="relative shrink-0">
    <span className="grid h-10 w-10 place-items-center rounded-full bg-moss/15 text-sm font-semibold text-moss">{name.trim()[0]?.toUpperCase() ?? '?'}</span>
    {online !== undefined && <Dot online={online} className="absolute -bottom-0.5 -right-0.5" />}
  </span>
);

export default function ChatHub() {
  const [data, setData] = useState<Data | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState(''); const [sending, setSending] = useState(false);
  const [uid, setUid] = useState(''); const [adding, setAdding] = useState(false);
  const box = useRef<HTMLDivElement>(null); const stick = useRef(true); const activeRef = useRef<string | null>(null); const timer = useRef<any>(null);
  useTick();
  activeRef.current = active;

  const load = useCallback(async () => {
    try { const r = await fetch('/api/chat/contacts', { cache: 'no-store' }); if (r.ok) setData(await r.json()); } catch {}
  }, []);
  const refresh = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(load, 250); }, [load]);
  const markSeen = useCallback((cid: string) => { fetch(`/api/chat/thread/${cid}`, json('PATCH')).catch(() => {}); }, []);
  const add = useCallback((m: Msg) => setMsgs((l) => (l && !l.some((x) => x.id === m.id) ? [...l, m] : l)), []);

  useEffect(() => { load(); const i = setInterval(load, 30000); return () => { clearInterval(i); clearTimeout(timer.current); }; }, [load]);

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
        if (d.startsWith('dm+')) { const m: Msg = JSON.parse(d.slice(3)); if (m.contactId === activeRef.current) { add(m); if (!data || m.from !== data.me.id) markSeen(m.contactId); } refresh(); }
        else if (d.startsWith('dmx+')) { const x = JSON.parse(d.slice(4)); if (x.contactId === activeRef.current) setMsgs((l) => l && l.filter((m) => m.id !== x.id)); refresh(); }
        else if (d.startsWith('contacts') || d.startsWith('seen')) refresh();
      } catch {}
    };
    window.addEventListener(INBOX_EVENT, h); return () => window.removeEventListener(INBOX_EVENT, h);
  }, [add, markSeen, refresh, data]);

  // Teman yang dihapus saat percakapannya terbuka
  useEffect(() => { if (active && data && !data.friends.some((f) => f.contactId === active)) setActive(null); }, [data, active]);
  useLayoutEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs, active]);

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
      if (r.ok) { add(d); setText(''); } else toast.error(d.error || 'Gagal mengirim pesan.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setSending(false);
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  async function del(m: Msg) {
    const r = await fetch(`/api/chat/thread/${m.contactId}`, json('DELETE', { id: m.id }));
    if (r.ok) setMsgs((l) => l && l.filter((x) => x.id !== m.id)); else toast.error('Pesan tidak bisa dihapus.');
  }
  const copyId = () => { if (data) navigator.clipboard?.writeText(data.me.id).then(() => toast.success('ID kamu disalin.'), () => toast.error('Gagal menyalin.')); };

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-[28rem] md:h-[calc(100dvh-10.5rem)] overflow-hidden rounded-2xl border border-ink/10 bg-card md:grid md:grid-cols-[21rem_1fr]">
      {/* ===== Daftar teman ===== */}
      <aside className={`${active ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col border-ink/10 md:border-r`} aria-label="Daftar teman">
        <div className="space-y-3 border-b border-ink/10 p-4">
          <h1 className="flex items-center gap-2 font-display text-xl font-semibold"><FiMessageCircle className="text-moss" />Chat</h1>
          <div className="rounded-xl bg-ink/5 p-3 text-xs">
            <p className="text-ink/55">ID kamu (bagikan agar teman bisa menambahkanmu)</p>
            <button onClick={copyId} disabled={!data} className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 font-mono text-[12px] hover:text-moss"><span className="truncate">{data?.me.id || '…'}</span><FiCopy className="shrink-0" /></button>
          </div>
          <form onSubmit={addFriend} className="flex gap-2">
            <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="Tempel ID pengguna…" aria-label="ID pengguna yang ingin ditambahkan" className="inp !py-2 font-mono text-sm" />
            <button disabled={adding || !uid.trim()} aria-label="Tambah teman" title="Tambah teman" className="btn grid w-11 shrink-0 place-items-center !px-0"><FiUserPlus size={18} /></button>
          </form>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!!data?.incoming.length && (
            <section className="border-b border-ink/10 p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Permintaan masuk</h2>
              {data.incoming.map((p) => (
                <div key={p.contactId} className="a-rise flex items-center gap-3 rounded-xl p-2"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-ink/50">{ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'accept', `${p.name} sekarang temanmu.`)} aria-label={`Terima ${p.name}`} className="grid h-8 w-8 place-items-center rounded-lg bg-moss text-white hover:brightness-110"><FiCheck /></button>
                  <button onClick={() => act(p.contactId, 'decline', 'Permintaan ditolak.')} aria-label={`Tolak ${p.name}`} className="grid h-8 w-8 place-items-center rounded-lg border border-ink/15 hover:bg-rose-500/10 hover:text-rose-500"><FiX /></button>
                </div>
              ))}
            </section>
          )}

          <section className="p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Teman {data ? `(${data.friends.length})` : ''}</h2>
            {data && !data.friends.length && <p className="px-3 py-6 text-center text-sm text-ink/45">Belum ada teman. Tempel ID pengguna di atas untuk mulai chat.</p>}
            {data?.friends.map((f) => (
              <button key={f.contactId} onClick={() => setActive(f.contactId)} aria-current={f.contactId === active} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${f.contactId === active ? 'bg-moss/10' : 'hover:bg-ink/5'}`}>
                <Avatar name={f.name} online={f.online} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-medium">{f.name}</span>{f.last && <span className="shrink-0 text-[10px] text-ink/40">{hm(f.last.createdAt)}</span>}</span>
                  <span className="block truncate text-xs text-ink/55">{f.last ? `${f.last.mine ? 'Kamu: ' : ''}${f.last.text}` : f.online ? 'Online' : 'Belum ada pesan'}</span></span>
                {f.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-moss px-1.5 text-[11px] font-bold text-white">{f.unread}</span>}
              </button>
            ))}
          </section>

          {!!data?.outgoing.length && (
            <section className="border-t border-ink/10 p-2"><h2 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Menunggu persetujuan</h2>
              {data.outgoing.map((p) => (
                <div key={p.contactId} className="flex items-center gap-3 rounded-xl p-2"><Avatar name={p.name} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-ink/50">Dikirim {ago(p.createdAt)}</p></div>
                  <button onClick={() => act(p.contactId, 'cancel', 'Permintaan dibatalkan.')} className="rounded-lg border border-ink/15 px-2.5 py-1 text-xs hover:bg-ink/5">Batalkan</button>
                </div>
              ))}
            </section>
          )}
        </div>
      </aside>

      {/* ===== Percakapan ===== */}
      <section className={`${active ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`} aria-label="Percakapan">
        {!friend ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-ink/45"><div><FiMessageCircle size={36} className="mx-auto mb-3 opacity-40" /><p className="text-sm">Pilih teman untuk mulai mengobrol.</p></div></div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-ink/10 px-3 py-3 sm:px-4">
              <button onClick={() => setActive(null)} aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-ink/5 md:hidden"><FiArrowLeft /></button>
              <Avatar name={friend.name} online={friend.online} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{friend.name}</p><p className="text-xs"><Status online={friend.online} lastSeen={friend.lastSeen} /></p></div>
              <button onClick={() => { if (confirm(`Hapus ${friend.name} dari teman? Riwayat chat kalian juga dihapus.`)) act(friend.contactId, 'remove', 'Teman dihapus.'); }} aria-label="Hapus teman" title="Hapus teman" className="grid h-9 w-9 place-items-center rounded-lg text-ink/40 hover:bg-rose-500/10 hover:text-rose-500"><FiUserMinus size={17} /></button>
            </header>

            <div ref={box} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4 sm:px-4" role="log" aria-live="polite">
              {msgs === null && <p className="py-10 text-center text-sm text-ink/45">Memuat pesan…</p>}
              {msgs?.length === 0 && <p className="py-10 text-center text-sm text-ink/45">Belum ada pesan. Sapa {friend.name.split(/\s+/)[0]}!</p>}
              {msgs?.map((m, i) => {
                const mine = m.from === data!.me.id; const prev = msgs[i - 1];
                const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
                const head = newDay || prev.from !== m.from || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60000;
                return (
                  <div key={m.id}>
                    {newDay && <p className="my-3 text-center text-[11px] font-medium uppercase tracking-wide text-ink/40">{day(m.createdAt)}</p>}
                    <div className={`group a-rise flex ${mine ? 'justify-end' : 'justify-start'} ${head ? 'mt-2' : ''}`}>
                      <div className={`flex max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div className={`flex items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
                          <p className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-md bg-moss text-white' : 'rounded-bl-md bg-ink/5'}`}>{m.text}</p>
                          {mine && <button onClick={() => del(m)} aria-label="Hapus pesan" title="Hapus" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:opacity-100 group-hover:opacity-100"><FiTrash2 size={13} /></button>}
                        </div>
                        <span className="px-1 pt-0.5 text-[10px] text-ink/40">{hm(m.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={send} className="flex items-end gap-2 border-t border-ink/10 p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} rows={1} maxLength={1000} placeholder="Tulis pesan… (Enter kirim, Shift+Enter baris baru)" aria-label="Tulis pesan"
                className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-base outline-none transition placeholder:text-ink/40 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm" />
              <button type="submit" disabled={sending || !text.trim()} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 active:scale-90 disabled:opacity-40"><FiSend size={18} /></button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
