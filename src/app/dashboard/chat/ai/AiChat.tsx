'use client';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FiZap, FiSend, FiTrash2, FiPlus, FiCheck, FiUser, FiChevronDown, FiTarget, FiAlertCircle, FiCalendar, FiLayers } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { addDays } from '@/lib/taskx';

type Sug = { title: string; priority: 'low' | 'med' | 'high'; dueOffsetDays: number; wid: string; done?: boolean };
type Msg = { id: string; role: 'user' | 'model'; text: string; tasks?: Sug[]; err?: boolean };
const PR = { low: 'Rendah', med: 'Sedang', high: 'Tinggi' } as const;
const PR_STYLE = {
  low: { bar: 'bg-sky-500', chip: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  med: { bar: 'bg-amber-500', chip: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  high: { bar: 'bg-rose-500', chip: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
} as const;
const START = [
  { t: 'Apa prioritasku hari ini?', Icon: FiTarget },
  { t: 'Tugas apa yang terlambat?', Icon: FiAlertCircle },
  { t: 'Buatkan rencana belajar 1 minggu untuk ujian', Icon: FiCalendar },
  { t: 'Bantu aku pecah proyek besar jadi langkah kecil', Icon: FiLayers },
];
const pad = (n: number) => String(n).padStart(2, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const Wave = ({ className = 'bg-current', size = 'h-1.5 w-1.5' }: { className?: string; size?: string }) => (
  <span className="inline-flex items-center gap-1" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={`c-wave rounded-full ${size} ${className}`} style={{ animationDelay: `${i * 150}ms` }} />)}</span>
);
const AiAvatar = ({ busy }: { busy?: boolean }) => (
  <span className="relative grid h-8 w-8 shrink-0 place-items-center" aria-hidden>
    {busy && <span className="c-ring absolute inset-0 rounded-full bg-moss/40" />}
    <span className="relative grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-moss to-teal-600 text-white shadow-md shadow-moss/30"><FiZap size={15} /></span>
  </span>
);

// Chat AI (Gemini) yang tahu tugas dan folder-mu. Riwayat disimpan di perangkat ini saja (localStorage).
export default function AiChat({ uid, name, folders }: { uid: string; name: string; folders: { id: string; name: string; type: string }[] }) {
  const key = `tf-aichat:${uid}`;
  const [msgs, setMsgs] = useState<Msg[]>([]); const [ready, setReady] = useState(false);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState<{ id: string; n: number } | null>(null); // efek mengetik untuk balasan AI yang baru datang
  const [atBottom, setAtBottom] = useState(true); const [sendTick, setSendTick] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false); const [clearing, setClearing] = useState(false); const clearTimer = useRef<any>(null);
  const box = useRef<HTMLDivElement>(null); const ta = useRef<HTMLTextAreaElement>(null); const stick = useRef(true);
  const today = localIso(new Date()); const fname = (id: string) => folders.find((f) => f.id === id)?.name || 'Folder';

  useEffect(() => { try { const a = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(a)) setMsgs(a); } catch {} setReady(true); }, [key]);
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify(msgs.slice(-40))); } catch {} }, [msgs, ready, key]);
  useLayoutEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs, busy, rev?.n]);
  // Munculkan balasan AI kata demi kata (3 kata per 28 ms)
  useEffect(() => {
    if (!rev) return;
    const m = msgs.find((x) => x.id === rev.id); if (!m) { setRev(null); return; }
    const total = m.text.split(/(\s+)/).length;
    if (rev.n >= total) { setRev(null); return; }
    const t = setTimeout(() => setRev((r) => r && { ...r, n: Math.min(total, r.n + 3) }), 28);
    return () => clearTimeout(t);
  }, [rev, msgs]);
  // Dialog konfirmasi: Esc menutup; timer hapus dibersihkan saat komponen dilepas
  useEffect(() => { if (!confirmOpen) return; const h = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setConfirmOpen(false); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [confirmOpen]);
  useEffect(() => () => clearTimeout(clearTimer.current), []);
  // Tinggi kolom tulis mengikuti isi (maksimal 8rem)
  useLayoutEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 128) + 'px'; } }, [text]);
  const toBottom = () => { const el = box.current; if (el) { stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); } };

  const ask = async (q: string, base = msgs) => {
    const t = q.trim(); if (!t || busy) return;
    const next: Msg[] = [...base, { id: rid(), role: 'user', text: t }];
    stick.current = true; setMsgs(next); setText(''); setBusy(true); setSendTick((n) => n + 1);
    try {
      // Pesan galat tidak ikut dikirim sebagai konteks
      const hist = next.filter((m) => !m.err).map((m) => ({ role: m.role, text: m.text }));
      const r = await fetch('/api/ai', { method: 'POST', body: JSON.stringify({ action: 'chat', messages: hist }) }); const d = await r.json().catch(() => ({}));
      const mid = rid();
      setMsgs((l) => [...l, r.ok ? { id: mid, role: 'model', text: d.reply, tasks: d.tasks?.length ? d.tasks : undefined } : { id: mid, role: 'model', text: d.error || 'Gagal menghubungi AI.', err: true }]);
      if (r.ok && typeof d.reply === 'string' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setRev({ id: mid, n: 0 });
    } catch { setMsgs((l) => [...l, { id: rid(), role: 'model', text: 'Koneksi bermasalah. Coba kirim lagi.', err: true }]); }
    setBusy(false); ta.current?.focus();
  };
  const submit = (e?: FormEvent) => { e?.preventDefault(); ask(text); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } };
  const retry = () => { const i = [...msgs].map((m) => m.role).lastIndexOf('user'); if (i < 0) return; const q = msgs[i].text; ask(q, msgs.slice(0, i)); };
  const clear = () => { if (msgs.length && !busy) setConfirmOpen(true); };
  // Hapus semua chat: pesan keluar satu per satu (animasi), lalu riwayat di perangkat dikosongkan
  const doClear = () => {
    setConfirmOpen(false); setClearing(true);
    clearTimer.current = setTimeout(() => { setRev(null); setMsgs([]); setClearing(false); toast.success('Semua chat dihapus.'); }, 360);
  };

  const addTask = async (mid: string, i: number) => {
    const m = msgs.find((x) => x.id === mid); const s = m?.tasks?.[i]; if (!s || s.done) return;
    try {
      const r = await fetch(`/api/workspaces/${s.wid}/tasks`, { method: 'POST', body: JSON.stringify({ title: s.title, priority: s.priority, due: addDays(today, s.dueOffsetDays), assignee: uid }) });
      if (!r.ok) throw new Error();
      setMsgs((l) => l.map((x) => (x.id === mid ? { ...x, tasks: x.tasks!.map((t, k) => (k === i ? { ...t, done: true } : t)) } : x))); toast.success(`Ditambahkan ke ${fname(s.wid)}.`);
    } catch { toast.error('Gagal menambahkan tugas.'); }
  };

  const lastModelIdx = msgs.map((m) => m.role).lastIndexOf('model');
  return (
    <>
    <section className="a-rise flex h-[calc(100dvh-13rem)] min-h-[26rem] w-full flex-col overflow-hidden rounded-[2rem] border border-ink/10 bg-card shadow-xl shadow-ink/5 md:h-[calc(100dvh-14rem)]" aria-label="Chat AI">
      <header className="relative z-[2] flex items-center gap-3 border-b border-ink/10 bg-gradient-to-b from-moss/[0.08] to-transparent px-4 py-3">
        <span className="relative grid h-11 w-11 shrink-0 place-items-center">
          {busy && <span aria-hidden className="c-ring absolute inset-0 rounded-2xl bg-moss/40" />}
          <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-moss to-teal-600 text-white shadow-md shadow-moss/30"><FiZap size={20} /></span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-semibold leading-tight">Chat AI</h1>
          <p className="truncate text-xs text-ink/55">{busy ? <span className="inline-flex items-center gap-1.5 text-moss">Sedang berpikir<Wave size="h-1 w-1" /></span> : 'Gemini · tahu tugas dan foldermu'}</p>
        </div>
        <button onClick={clear} disabled={!msgs.length || busy || clearing} aria-label="Hapus semua chat" title="Hapus semua chat" className="flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm text-ink/50 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90 disabled:opacity-30 sm:px-3"><FiTrash2 size={17} /><span className="hidden sm:inline">Hapus semua</span></button>
      </header>

      <div className="c-wall relative min-h-0 flex-1 overflow-hidden bg-ink/[0.025]">
        <span aria-hidden className="a-float pointer-events-none absolute -left-10 top-10 h-48 w-48 rounded-full bg-moss/10 blur-3xl" />
        <span aria-hidden className="a-float pointer-events-none absolute -right-10 bottom-10 h-56 w-56 rounded-full bg-violet-400/10 blur-3xl [animation-delay:-4s]" />
        <div ref={box} onScroll={(e) => { const el = e.currentTarget; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80; stick.current = near; setAtBottom(near); }} className="relative z-[1] h-full space-y-4 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" role="log" aria-live="polite">
          {ready && msgs.length === 0 && (
            <div className="mx-auto max-w-xl space-y-6 py-6 text-center">
              <div className="a-rise relative">
                <span className="relative mx-auto mb-4 grid h-20 w-20 place-items-center">
                  <span aria-hidden className="c-ring absolute inset-0 rounded-3xl bg-moss/25" />
                  <span aria-hidden className="c-ring absolute inset-0 rounded-3xl bg-moss/25 [animation-delay:1.3s]" />
                  <span className="a-float relative grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-moss to-teal-600 text-white shadow-xl shadow-moss/30"><FiZap size={32} /></span>
                </span>
                <p className="font-display text-2xl font-semibold">Halo, <span className="bg-gradient-to-r from-moss to-teal-500 bg-clip-text text-transparent">{name.split(/\s+/)[0]}</span>!</p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink/60">Tanya apa saja soal tugasmu, minta saran prioritas, atau minta dibuatkan rencana lalu tambahkan ke folder dengan satu klik.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {START.map(({ t, Icon }, i) => (
                  <button key={t} onClick={() => ask(t)} style={{ animationDelay: `${150 + i * 70}ms` }} className="a-rise group flex items-center gap-3 rounded-2xl bg-card p-3 text-left text-sm shadow-sm ring-1 ring-ink/10 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-moss/10 hover:ring-moss/40 active:scale-[.97]">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-moss/10 text-moss transition group-hover:bg-gradient-to-br group-hover:from-moss group-hover:to-teal-600 group-hover:text-white"><Icon size={16} /></span>
                    <span className="min-w-0 flex-1 text-ink/80">{t}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, idx) => {
            const mine = m.role === 'user';
            const typingNow = rev?.id === m.id;
            const shown = typingNow ? m.text.split(/(\s+)/).slice(0, rev!.n).join('') : m.text;
            return (
              <div key={m.id} style={clearing ? { animationDelay: `${Math.min(msgs.length - 1 - idx, 10) * 25}ms` } : undefined} className={`${clearing ? 'a-leave' : mine ? 'c-msg-r' : 'c-msg-l'} flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                {mine ? <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/10 text-ink/70" aria-hidden><FiUser size={15} /></span> : <AiAvatar />}
                <div className={`flex min-w-0 max-w-[85%] flex-col gap-2 ${mine ? 'items-end' : 'items-start'}`}>
                  <p className={`whitespace-pre-wrap rounded-[1.25rem] px-4 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] ${mine ? 'rounded-tr-md bg-gradient-to-br from-moss to-moss/85 text-white shadow-md shadow-moss/20' : m.err ? 'a-shake rounded-tl-md bg-rose-500/10 text-rose-500 ring-1 ring-rose-500/20' : 'rounded-tl-md bg-card shadow-sm ring-1 ring-ink/10'}`}>
                    {shown}{typingNow && <span aria-hidden className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse rounded bg-moss" />}
                  </p>
                  {m.err && idx === msgs.length - 1 && <button onClick={retry} className="text-xs font-medium text-rose-500 underline underline-offset-2">Coba lagi</button>}
                  {m.tasks && !typingNow && (
                    <ul className="w-full space-y-2" aria-label="Tugas yang disarankan">
                      {m.tasks.map((s, i) => (
                        <li key={i} style={{ animationDelay: `${i * 70}ms` }} className="a-rise relative flex items-center gap-2.5 overflow-hidden rounded-2xl bg-card p-2.5 pl-4 shadow-sm ring-1 ring-ink/10 transition hover:shadow-md">
                          <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${PR_STYLE[s.priority].bar}`} />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-sm font-medium ${s.done ? 'text-ink/45 line-through' : ''}`}>{s.title}</span>
                            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink/50">
                              <span className={`rounded-full px-2 py-0.5 font-medium ${PR_STYLE[s.priority].chip}`}>{PR[s.priority]}</span>
                              <span>tenggat {addDays(today, s.dueOffsetDays).slice(8, 10)}/{addDays(today, s.dueOffsetDays).slice(5, 7)}</span><span aria-hidden>·</span><span className="truncate">{fname(s.wid)}</span>
                            </span>
                          </span>
                          <button onClick={() => addTask(m.id, i)} disabled={s.done} className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium transition duration-200 active:scale-95 ${s.done ? 'bg-moss/10 text-moss' : 'bg-gradient-to-br from-moss to-teal-600 text-white shadow-md shadow-moss/25 hover:-translate-y-0.5 hover:brightness-110'}`}>{s.done ? <><FiCheck size={13} className="a-pop" />Ditambahkan</> : <><FiPlus size={13} />Tambah</>}</button>
                        </li>
                      ))}
                      {m.tasks.filter((s) => !s.done).length > 1 && idx === lastModelIdx && (
                        <li><button onClick={async () => { for (let i = 0; i < m.tasks!.length; i++) await addTask(m.id, i); }} className="rounded-full bg-moss/10 px-3.5 py-1.5 text-xs font-medium text-moss transition hover:bg-moss hover:text-white active:scale-95">Tambahkan semua</button></li>
                      )}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
          {busy && (
            <div className="a-rise flex gap-2.5" role="status" aria-label="AI sedang mengetik"><AiAvatar busy />
              <span className="inline-flex items-center rounded-[1.25rem] rounded-tl-md bg-card px-4 py-3.5 shadow-sm ring-1 ring-ink/10"><Wave className="bg-moss" /></span></div>
          )}
        </div>
        {!atBottom && (
          <button onClick={toBottom} aria-label="Ke pesan terbaru" className="a-pop absolute bottom-3 right-3 z-[2] grid h-10 w-10 place-items-center rounded-full bg-card text-ink/70 shadow-lg ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:text-moss active:scale-90 sm:right-5"><FiChevronDown size={20} /></button>
        )}
      </div>

      <form onSubmit={submit} className="relative bg-card px-3 pb-3 pt-2.5">
        {text.length > 1600 && <span className={`a-fade absolute right-7 top-0 -translate-y-0.5 text-[10px] font-medium ${text.length >= 2000 ? 'text-rose-500' : 'text-ink/40'}`}>{text.length}/2000</span>}
        <div className="flex items-end gap-2 rounded-[1.75rem] border border-ink/10 bg-ink/[0.04] p-1.5 pl-4 transition-all duration-300 focus-within:border-moss focus-within:bg-card focus-within:shadow-lg focus-within:shadow-moss/10 focus-within:ring-4 focus-within:ring-moss/15">
          <textarea ref={ta} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} rows={1} maxLength={2000} placeholder="Tanya AI… (Enter kirim, Shift+Enter baris baru)" aria-label="Pesan untuk AI"
            className="max-h-32 min-h-[2.5rem] min-w-0 flex-1 resize-none bg-transparent py-2 text-base leading-snug outline-none placeholder:text-ink/40 sm:text-sm" />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Kirim" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-moss to-teal-600 text-white shadow-lg shadow-moss/30 transition duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-90 disabled:translate-y-0 disabled:from-ink/10 disabled:to-ink/10 disabled:text-ink/30 disabled:shadow-none"><FiSend key={sendTick} size={18} className={`${sendTick ? 'c-fly' : ''} -translate-x-px translate-y-px`} /></button>
        </div>
        <p className="mt-2 px-2 text-[11px] text-ink/40">AI bisa keliru, periksa sebelum dipakai. Judul tugasmu dikirim ke Google Gemini; riwayat chat hanya disimpan di perangkat ini.</p>
      </form>
    </section>

    {confirmOpen && (
      <div className="a-fade fixed inset-0 z-[60] grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" onClick={() => setConfirmOpen(false)} role="presentation">
        <div role="alertdialog" aria-modal="true" aria-labelledby="ai-del-t" aria-describedby="ai-del-d" onClick={(e) => e.stopPropagation()} className="c-dialog w-full max-w-sm rounded-3xl bg-card p-5 text-center shadow-2xl ring-1 ring-ink/10">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/10 text-rose-500"><FiTrash2 size={24} className="a-shake" /></span>
          <h2 id="ai-del-t" className="font-display text-lg font-semibold">Hapus semua chat?</h2>
          <p id="ai-del-d" className="mt-1 text-sm text-ink/60">{msgs.length} pesan akan dihapus dari perangkat ini. Tindakan ini tidak bisa dibatalkan.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button autoFocus onClick={() => setConfirmOpen(false)} className="rounded-xl border border-ink/15 py-2.5 text-sm font-medium transition hover:bg-ink/5 active:scale-95">Batal</button>
            <button onClick={doClear} className="rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 py-2.5 text-sm font-medium text-white shadow-md shadow-rose-500/30 transition hover:brightness-110 active:scale-95">Hapus semua</button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}