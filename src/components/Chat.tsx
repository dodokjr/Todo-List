'use client';
import UserBadge from '@/components/UserBadge';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from '@/lib/toast';
import { FiSend, FiTrash2, FiMessageSquare, FiSmile, FiCornerUpLeft, FiX, FiZap, FiChevronDown } from 'react-icons/fi';
import { splitMentions } from '@/lib/taskx';
import { MentionPop, applyMention, mentionState, type MState } from './Mention';
import type { M } from './Members';
import { Dot, useTick } from './Presence';
import { RESYNC_EVENT } from './PresenceBeacon';
import EmojiPicker from './EmojiPicker';
import { stickerOf, stickerText, preview } from '@/lib/stickers';

export type Msg = { id: string; userId: string; name: string; text: string; createdAt: string; reacts?: Record<string, string[]>; replyTo?: string; pending?: 'sending' | 'failed'; cid?: string }; // pending/cid: pesan yang belum dikonfirmasi server (lihat ChatHub)
const EMOJIS = ['👍', '❤️', '😂', '🎉', '🙏', '👀']; // reaksi cepat; emoji lain lewat tombol ▾
export const CHAT_EVENT = 'tf-chat'; // Board meneruskan pesan SSE "chat+{json}" / "chat-{id}" lewat event window ini

const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Hari ini' : d.toDateString() === y.toDateString() ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};

export default function Chat({ wid, me, isAdmin, ms }: { wid: string; me: string; isAdmin: boolean; ms: M[] }) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Msg | null>(null); // pesan yang sedang dibalas
  const [pick, setPick] = useState<string | null>(null); // id pesan yang pemilih emojinya terbuka
  const [emojiOpen, setEmojiOpen] = useState(false); // pemilih emoji/stiker di kolom pesan
  const [mst, setMst] = useState<MState | null>(null); // saran @mention
  const [mi, setMi] = useState(0);
  const [ai, setAi] = useState<{ busy: boolean; text: string; err: string } | null>(null); // ringkasan AI
  const taRef = useRef<HTMLTextAreaElement>(null);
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
      else if (d.startsWith('chatr+')) { try { const r = JSON.parse(d.slice(6)); setMsgs((l) => l && l.map((x) => (x.id === r.id ? { ...x, reacts: r.reacts } : x))); } catch {} }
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
      const r = await fetch(url, { method: 'POST', body: JSON.stringify({ text: tmp.text, replyTo: tmp.replyTo || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) setMsgs((l) => l && (l.some((x) => x.id === d.id) ? l.filter((x) => x.id !== tmp.id) : l.map((x) => (x.id === tmp.id ? { ...d, cid: x.cid || x.id } : x))));
      else { markFailed(tmp.id); toast.error(d.error || 'Gagal mengirim pesan.'); }
    } catch { markFailed(tmp.id); toast.error('Koneksi bermasalah. Ketuk "Coba lagi" pada pesan.'); }
  }, [url]);
  function send(e?: FormEvent) { const t = text.trim(); e?.preventDefault(); if (!t) return; setText(''); sendText(t); }
  const sendSticker = (url: string) => sendText(stickerText(url));
  const insertEmoji = (e: string) => {
    const el = taRef.current; const a = el?.selectionStart ?? text.length, b = el?.selectionEnd ?? text.length;
    const v = (text.slice(0, a) + e + text.slice(b)).slice(0, 1000); setText(v);
    requestAnimationFrame(() => { if (el) { el.focus(); const c = Math.min(a + e.length, v.length); el.setSelectionRange(c, c); } });
  };
  function sendText(t: string) {
    const tmp: Msg = { id: 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), userId: me, name: ms.find((x) => x.userId === me)?.name || 'Kamu', text: t, createdAt: new Date().toISOString(), replyTo: reply?.id && !reply.pending ? reply.id : '', pending: 'sending' };
    stick.current = true; setReply(null); setMst(null); setEmojiOpen(false); setMsgs((l) => (l ? [...l, tmp] : l)); post(tmp);
  }
  const retry = (m: Msg) => { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, pending: 'sending' } : x))); post({ ...m, pending: 'sending' }); };
  const chooseMention = (m: M) => { if (!mst) return; const r = applyMention(text, mst, m, ms); setText(r.text); setMst(null); requestAnimationFrame(() => { const el = taRef.current; if (el) { el.focus(); el.setSelectionRange(r.caret, r.caret); } }); };
  const onChange = (v: string, caret: number) => { setText(v); const st = mentionState(v, caret, ms, me); setMst(st); setMi(0); };
  const react = async (m: Msg, emoji: string) => {
    setPick(null); if (m.pending) return;
    const had = (m.reacts?.[emoji] || []).includes(me);
    const upd = (r: Record<string, string[]> | undefined, on: boolean) => { const o = { ...(r || {}) }; const set = new Set(o[emoji] || []); if (on) set.add(me); else set.delete(me); if (set.size) o[emoji] = [...set]; else delete o[emoji]; return o; };
    setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: upd(x.reacts, !had) } : x))); // optimistis
    try {
      const r = await fetch(url, { method: 'PATCH', body: JSON.stringify({ id: m.id, emoji }) }); const d = await r.json().catch(() => ({}));
      if (r.ok && d.reacts) setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: d.reacts } : x))); else throw new Error();
    } catch { setMsgs((l) => l && l.map((x) => (x.id === m.id ? { ...x, reacts: upd(x.reacts, had) } : x))); toast.error('Reaksi gagal dikirim.'); }
  };
  const summarize = async () => {
    setAi({ busy: true, text: '', err: '' });
    try {
      const r = await fetch('/api/ai', { method: 'POST', body: JSON.stringify({ action: 'summarize', wid }) }); const d = await r.json().catch(() => ({}));
      setAi(r.ok ? { busy: false, text: d.text, err: '' } : { busy: false, text: '', err: d.error || 'Gagal meringkas.' });
    } catch { setAi({ busy: false, text: '', err: 'Koneksi bermasalah.' }); }
  };
  const byId = (id?: string) => (id ? msgs?.find((x) => x.id === id) : undefined);
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mst) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMi((i) => (i + 1) % mst.list.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMi((i) => (i - 1 + mst.list.length) % mst.list.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); chooseMention(mst.list[mi] || mst.list[0]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setMst(null); return; }
    }
    if (e.key === 'Escape' && (reply || emojiOpen)) { setReply(null); setEmojiOpen(false); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };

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
        <button type="button" onClick={summarize} disabled={ai?.busy} title="Ringkas diskusi dengan AI (Gemini)" className="flex items-center gap-1.5 rounded-full bg-moss/10 px-2.5 py-1 text-xs font-medium text-moss transition hover:bg-moss/20 active:scale-95 disabled:opacity-60"><FiZap size={12} className={ai?.busy ? 'animate-pulse' : ''} />{ai?.busy ? 'Meringkas…' : 'Ringkas AI'}</button>
        <span className="ml-auto flex max-w-full gap-1 overflow-x-auto text-xs text-ink/60">
          {online.map((m) => <span key={m.userId} className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">{m.userId === me ? 'Kamu' : m.name.split(/\s+/)[0]}</span>)}
        </span>
      </header>

      {ai && !ai.busy && (ai.text || ai.err) && (
        <div className="a-rise relative border-b border-ink/10 bg-moss/[0.06] px-4 py-3 text-sm">
          <button onClick={() => setAi(null)} aria-label="Tutup ringkasan" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-ink/40 hover:bg-ink/5 hover:text-ink"><FiX size={14} /></button>
          {ai.err ? <p className="pr-8 text-rose-500">{ai.err}</p> : (<><p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-moss"><FiZap size={12} />Ringkasan AI</p><p className="max-h-48 overflow-y-auto whitespace-pre-wrap pr-8 text-ink/80">{ai.text}</p></>)}
        </div>
      )}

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
                  {head && !mine && <span className="mb-0.5 px-1 text-xs text-ink/55">{m.name}<UserBadge uid={m.userId} /></span>}
                  <div className={`relative ${pick === m.id || pick === 'more:' + m.id ? 'z-20' : ''} flex items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
                    <div className={`min-w-0 ${stickerOf(m.text) ? '' : `rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-md bg-moss text-white' : 'rounded-bl-md bg-ink/5'}`}`}>
                      {m.replyTo && (() => { const q = byId(m.replyTo); return (
                        <p className={`mb-1.5 max-w-[16rem] truncate rounded-lg border-l-2 px-2 py-1 text-xs ${mine ? 'border-white/60 bg-white/15 text-white/85' : 'border-moss bg-ink/5 text-ink/60'}`}>
                          {q ? <><b className="font-medium">{q.userId === me ? 'Kamu' : q.name}</b> · {preview(q.text)}</> : 'Pesan sebelumnya'}
                        </p>); })()}
                      {stickerOf(m.text)
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={stickerOf(m.text)!} alt="Stiker" loading="lazy" referrerPolicy="no-referrer" className="max-h-40 w-auto max-w-[10rem] object-contain" />
                        : <p className="whitespace-pre-wrap break-words">{splitMentions(m.text, ms).map((x, k) => x.m ? <b key={k} className={`rounded px-0.5 font-semibold ${mine ? 'bg-white/20' : 'bg-moss/15 text-moss'}`}>{x.s}</b> : <span key={k}>{x.s}</span>)}</p>}
                    </div>
                    {m.pending !== 'sending' && m.pending !== 'failed' && (
                      <>
                        <button onClick={() => { setReply(m); taRef.current?.focus(); }} aria-label="Balas pesan" title="Balas" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"><FiCornerUpLeft size={13} /></button>
                        <button onClick={() => setPick(pick === m.id ? null : m.id)} aria-label="Beri reaksi" title="Reaksi" aria-expanded={pick === m.id} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"><FiSmile size={13} /></button>
                      </>
                    )}
                    {pick === m.id && (
                      <div className={`a-pop absolute -top-10 z-10 flex gap-0.5 rounded-full border border-ink/10 bg-card px-1.5 py-1 shadow-lg ${mine ? 'right-0' : 'left-0'}`}>
                        {EMOJIS.map((e) => <button key={e} onClick={() => react(m, e)} className="grid h-7 w-7 place-items-center rounded-full text-base transition hover:scale-125 hover:bg-ink/5 active:scale-95">{e}</button>)}
                        <button onClick={() => setPick('more:' + m.id)} aria-label="Emoji lainnya" className="grid h-7 w-7 place-items-center rounded-full text-ink/50 hover:bg-ink/5"><FiChevronDown size={15} /></button>
                      </div>
                    )}
                    {pick === 'more:' + m.id && (
                      <div className={`absolute top-9 z-20 ${mine ? 'right-0' : 'left-0'}`}><EmojiPicker mode="react" onEmoji={(e) => react(m, e)} onClose={() => setPick(null)} /></div>
                    )}
                    {(mine || isAdmin) && m.pending !== 'sending' && (
                      <button onClick={() => del(m)} aria-label="Hapus pesan" title="Hapus" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/30 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:opacity-100 group-hover:opacity-100"><FiTrash2 size={13} /></button>
                    )}
                  </div>
                  {m.reacts && Object.keys(m.reacts).length > 0 && (
                    <div className={`mt-1 flex flex-wrap gap-1 ${mine ? 'justify-end' : ''}`}>
                      {Object.entries(m.reacts).map(([e, us]) => {
                        const on = us.includes(me);
                        return <button key={e} onClick={() => react(m, e)} title={us.map((u) => (u === me ? 'Kamu' : ms.find((x) => x.userId === u)?.name || 'Anggota')).join(', ')} aria-pressed={on} className={`a-pop flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 transition active:scale-90 ${on ? 'bg-moss/15 text-moss ring-moss/40' : 'bg-ink/5 ring-ink/10 hover:bg-ink/10'}`}>{e}<span className="font-mono">{us.length}</span></button>;
                      })}
                    </div>
                  )}
                  {m.pending === 'failed'
                    ? <span role="alert" className="flex items-center gap-2 px-1 pt-0.5 text-[11px] font-medium text-rose-500">Gagal terkirim <button type="button" onClick={() => retry(m)} className="underline underline-offset-2 hover:text-rose-600">Coba lagi</button></span>
                    : <span className="px-1 pt-0.5 text-[10px] text-ink/40">{m.pending ? 'Mengirim…' : hm(m.createdAt)}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {reply && (
        <div className="a-rise flex items-center gap-2 border-t border-ink/10 bg-ink/[0.03] px-3 py-2 text-xs text-ink/60">
          <FiCornerUpLeft size={13} className="shrink-0 text-moss" />
          <span className="min-w-0 flex-1 truncate">Membalas <b className="font-medium text-ink/80">{reply.userId === me ? 'dirimu' : reply.name}</b> · {preview(reply.text)}</span>
          <button onClick={() => setReply(null)} aria-label="Batalkan balasan" className="grid h-6 w-6 place-items-center rounded-md hover:bg-ink/10"><FiX size={13} /></button>
        </div>
      )}
      <form onSubmit={send} className="relative z-30 flex items-end gap-2 border-t border-ink/10 p-3">
        <MentionPop st={mst} idx={mi} onPick={chooseMention} onHover={setMi} />
        <button type="button" data-emoji-toggle onClick={() => setEmojiOpen((o) => !o)} aria-label="Emoji dan stiker" aria-expanded={emojiOpen} title="Emoji & stiker" className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition hover:bg-ink/5 ${emojiOpen ? 'text-moss' : 'text-ink/45'}`}><FiSmile size={20} /></button>
        {emojiOpen && <div className="absolute bottom-full left-3 mb-2"><EmojiPicker onEmoji={insertEmoji} onSticker={sendSticker} onClose={() => setEmojiOpen(false)} /></div>}
        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => onChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={onKey}
          rows={1}
          maxLength={1000}
          placeholder="Tulis pesan… (@ untuk menyebut, Enter kirim)"
          aria-label="Tulis pesan"
          className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-base outline-none transition placeholder:text-ink/40 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm"
        />
        <button type="submit" disabled={!text.trim()} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 active:scale-90 disabled:opacity-40"><FiSend size={18} /></button>
      </form>
    </section>
  );
}
