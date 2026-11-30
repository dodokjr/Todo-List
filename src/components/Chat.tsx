'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from '@/lib/toast';
import { FiSend, FiTrash2, FiMessageSquare } from 'react-icons/fi';
import type { M } from './Members';
import { Dot, useTick } from './Presence';
import { RESYNC_EVENT } from './PresenceBeacon';

export type Msg = { id: string; userId: string; name: string; text: string; createdAt: string; pending?: 'sending' | 'failed'; cid?: string }; // pending/cid: pesan yang belum dikonfirmasi server (lihat ChatHub)
export const CHAT_EVENT = 'tf-chat'; // Board meneruskan pesan SSE "chat+{json}" / "chat-{id}" lewat event window ini

const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Hari ini' : d.toDateString() === y.toDateString() ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};

export default function Chat({ wid, me, isAdmin, ms }: { wid: string; me: string; isAdmin: boolean; ms: M[] }) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // tetap di bawah bila pengguna memang sedang di bawah
  const url = `/api/workspaces/${wid}/chat`;
  useTick();

  // Gema pesan kita sendiri dari SSE menggantikan pesan 'mengirim' yang cocok, bukan menggandakannya
  const add = useCallback((m: Msg) => setMsgs((l) => {
    if (!l || l.some((x) => x.id === m.id)) return l;
    const k = m.userId === me ? l.findIndex((x) => x.pending === 'sending' && x.text === m.text) : -1;
    if (k < 0) return [...l, m];
    const n = [...l]; n[k] = { ...m, cid: l[k].cid || l[k].id }; return n;
  }), [me]);

  useEffect(() => {
    let off = false;
    fetch(url).then((x) => (x.ok ? x.json() : [])).then((d) => { if (!off) setMsgs(d); }).catch(() => { if (!off) { setMsgs([]); toast.error('Gagal memuat chat.'); } });
    return () => { off = true; };
  }, [url]);
  // Koneksi pulih / tab kembali dibuka: muat ulang riwayat (pesan yang dikirim selama terputus tidak diulang oleh server)
  useEffect(() => {
    const h = async () => {
      try {
        const x = await fetch(url, { cache: 'no-store' }); if (!x.ok) return; const d: Msg[] = await x.json();
        setMsgs((l) => { const keep = (l || []).filter((m) => m.pending && !d.some((y) => y.id === m.id)); return [...d.map((y) => { const o = l?.find((m) => m.id === y.id); return o?.cid ? { ...y, cid: o.cid } : y; }), ...keep]; });
      } catch {}
    };
    window.addEventListener(RESYNC_EVENT, h); return () => window.removeEventListener(RESYNC_EVENT, h);
  }, [url]);

  // Pesan real-time dari SSE yang dipegang Board
  useEffect(() => {
    const h = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      if (d.startsWith('chat+')) { try { add(JSON.parse(d.slice(5))); } catch {} }
      else if (d.startsWith('chat-')) { const id = d.slice(5); setMsgs((l) => l && l.filter((x) => x.id !== id)); }
    };
    window.addEventListener(CHAT_EVENT, h);
    return () => window.removeEventListener(CHAT_EVENT, h);
  }, [add]);

  useLayoutEffect(() => {
    const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  // Kirim optimistis: pesan langsung tampil dan kolom langsung kosong; bila gagal tetap ada dengan tombol "Coba lagi"
  const markFailed = (id: string) => setMsgs((l) => l && l.map((x) => (x.id === id ? { ...x, pending: 'failed' } : x)));
  const post = useCallback(async (tmp: Msg) => {
    try {
      const r = await fetch(url, { method: 'POST', body: JSON.stringify({ text: tmp.text }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) setMsgs((l) => l && (l.some((x) => x.id === d.id) ? l.filter((x) => x.id !== tmp.id) : l.map((x) => (x.id === tmp.id ? { ...d, cid: x.cid || x.id } : x))));
      else { markFailed(tmp.id); toast.error(d.error || 'Gagal mengirim pesan.'); }
    } catch { markFailed(tmp.id); toast.error('Koneksi bermasalah. Ketuk "Coba lagi" pada pesan.'); }
  }, [url]);
  function send(e?: FormEvent) {
    e?.preventDefault();
    const t = text.trim(); if (!t) return;
    const tmp: Msg = { id: 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), userId: me, name: ms.find((x) => x.userId === me)?.name || 'Kamu', text: t, createdAt: new Date().toISOString(), pending: 'sending' };
    stick.current = true; setText(''); setMsgs((l) => (l ? [...l, tmp] : l)); post(tmp);
  }
  const retry = (m: Msg) => { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, pending: 'sending' } : x))); post({ ...m, pending: 'sending' }); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };

  async function del(m: Msg) {
    if (m.pending) { setMsgs((l) => l && l.filter((x) => x.id !== m.id)); return; }
    const r = await fetch(url, { method: 'DELETE', body: JSON.stringify({ id: m.id }) });
    if (r.ok) setMsgs((l) => l && l.filter((x) => x.id !== m.id)); else toast.error('Pesan tidak bisa dihapus.');
  }

  const online = ms.filter((m) => m.online);
  return (
    <section className="flex h-[70vh] min-h-[26rem] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-card" aria-label="Chat grup">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/10 px-4 py-3 text-sm">
        <span className="flex items-center gap-2 font-medium"><FiMessageSquare className="text-moss" />Chat grup</span>
        <span className="flex items-center gap-1.5 text-xs text-ink/55" aria-live="polite"><Dot online={online.length > 0} />{online.length} dari {ms.length} online</span>
        <span className="ml-auto flex max-w-full gap-1 overflow-x-auto text-xs text-ink/60">
          {online.map((m) => <span key={m.userId} className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">{m.userId === me ? 'Kamu' : m.name.split(/\s+/)[0]}</span>)}
        </span>
      </header>

      <div
        ref={box}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4 sm:px-4"
        role="log"
        aria-live="polite"
      >
        {msgs === null && <p className="py-10 text-center text-sm text-ink/45">Memuat pesan…</p>}
        {msgs?.length === 0 && <p className="py-10 text-center text-sm text-ink/45">Belum ada pesan. Sapa timmu!</p>}
        {msgs?.map((m, i) => {
          const mine = m.userId === me; const prev = msgs[i - 1];
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          const head = newDay || prev.userId !== m.userId || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60000;
          const on = ms.find((x) => x.userId === m.userId)?.online;
          return (
            <div key={m.cid || m.id}>
              {newDay && <p className="my-3 text-center text-[11px] font-medium uppercase tracking-wide text-ink/40">{day(m.createdAt)}</p>}
              <div className={`group a-rise flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${head ? 'mt-2' : ''}`}>
                <span className="relative w-8 shrink-0" aria-hidden>
                  {head && !mine && (
                    <>
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-moss/10 text-xs font-semibold text-moss">{m.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                      <Dot online={on} className="absolute -bottom-0.5 -right-0.5" />
                    </>
                  )}
                </span>
                <div className={`flex max-w-[78%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  {head && !mine && <span className="mb-0.5 px-1 text-xs text-ink/55">{m.name}</span>}
                  <div className={`flex items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
                    <p className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-md bg-moss text-white' : 'rounded-bl-md bg-ink/5'}`}>{m.text}</p>
                    {(mine || isAdmin) && m.pending !== 'sending' && (
                      <button onClick={() => del(m)} aria-label="Hapus pesan" title="Hapus" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:opacity-100 group-hover:opacity-100"><FiTrash2 size={13} /></button>
                    )}
                  </div>
                  {m.pending === 'failed'
                    ? <span role="alert" className="flex items-center gap-2 px-1 pt-0.5 text-[11px] font-medium text-rose-500">Gagal terkirim <button type="button" onClick={() => retry(m)} className="underline underline-offset-2 hover:text-rose-600">Coba lagi</button></span>
                    : <span className="px-1 pt-0.5 text-[10px] text-ink/40">{m.pending ? 'Mengirim…' : hm(m.createdAt)}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-ink/10 p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          rows={1}
          maxLength={1000}
          placeholder="Tulis pesan… (Enter kirim, Shift+Enter baris baru)"
          aria-label="Tulis pesan"
          className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-base outline-none transition placeholder:text-ink/40 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm"
        />
        <button type="submit" disabled={!text.trim()} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 active:scale-90 disabled:opacity-40"><FiSend size={18} /></button>
      </form>
    </section>
  );
}
