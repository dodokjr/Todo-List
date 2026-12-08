'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { FiArrowLeft, FiInbox, FiMessageCircle, FiSend } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { everyVisible } from '@/lib/visible';
import { Avatar, Empty, surface } from './DevUi';

// Kotak masuk Developer: pesan dari pengguna yang memakai kontak "Developer" di chat. Balasan terkirim real-time ke pengguna.
type Row = { contactId: string; userId: string; name: string; unread: number; last: { text: string; createdAt: string; mine: boolean } | null };
type Msg = { id: string; from: string; text: string; createdAt: string; deleted?: boolean };
const json = (method: string, body: unknown) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const hm = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export default function DevInbox() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [active, setActive] = useState<Row | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const activeId = useRef(''); const end = useRef<HTMLDivElement>(null);
  activeId.current = active?.contactId || '';

  const loadList = useCallback(async () => {
    try { const r = await fetch('/api/dev/inbox', { cache: 'no-store' }); if (r.ok) setRows((await r.json()).list); } catch {}
  }, []);
  const loadThread = useCallback(async (id: string) => {
    try {
      const r = await fetch(`/api/dev/inbox?contactId=${encodeURIComponent(id)}`, { cache: 'no-store' }); if (!r.ok || id !== activeId.current) return;
      setMsgs(await r.json());
      fetch('/api/dev/inbox', json('PATCH', { contactId: id })).catch(() => {}); // tandai dibaca
      setRows((v) => v && v.map((x) => (x.contactId === id ? { ...x, unread: 0 } : x)));
    } catch {}
  }, []);

  useEffect(() => { loadList(); return everyVisible(() => { loadList(); if (activeId.current) loadThread(activeId.current); }, 8000); }, [loadList, loadThread]);
  useEffect(() => { if (active) { setMsgs(null); loadThread(active.contactId); } }, [active, loadThread]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs?.length]);

  async function send(e: FormEvent) {
    e.preventDefault(); const t = text.trim(); if (!t || !active || busy) return;
    setBusy(true);
    const r = await fetch('/api/dev/inbox', json('POST', { contactId: active.contactId, text: t })).catch(() => null);
    const d = await r?.json().catch(() => ({})); setBusy(false);
    if (!r?.ok) return toast.error(d?.error || 'Gagal mengirim balasan.');
    setText(''); setMsgs((l) => (l || []).concat(d)); loadList();
  }

  const unreadAll = (rows || []).reduce((n, r) => n + r.unread, 0);
  return (
    <div className="grid gap-4 md:grid-cols-[19rem_minmax(0,1fr)]">
      <section className={`${surface} overflow-hidden ${active ? 'hidden md:block' : ''}`} aria-label="Daftar percakapan">
        <h2 className="flex items-center gap-2 border-b border-ink/[0.08] px-4 py-3.5 text-sm font-semibold">
          Pesan pengguna
          {unreadAll > 0 && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">{unreadAll} baru</span>}
        </h2>
        {!rows && <p className="p-8 text-center text-sm text-ink/50">Memuat…</p>}
        {rows && !rows.length && <Empty icon={<FiInbox />}>Belum ada pesan masuk.</Empty>}
        <ul className="max-h-[60vh] overflow-y-auto p-2">
          {(rows || []).map((r) => {
            const on = active?.contactId === r.contactId;
            return (
              <li key={r.contactId}>
                <button onClick={() => setActive(r)} aria-current={on} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${on ? 'bg-moss/10' : 'hover:bg-ink/5'}`}>
                  <Avatar name={r.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${r.unread ? 'font-semibold' : 'font-medium'}`}>{r.name}</span>
                      {r.last && <span className={`shrink-0 text-[11px] ${r.unread ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'text-ink/40'}`}>{ago(r.last.createdAt)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/55">
                      <span className={`min-w-0 flex-1 truncate ${r.unread ? 'text-ink/80' : ''}`}>{r.last ? `${r.last.mine ? 'Kamu: ' : ''}${r.last.text}` : ''}</span>
                      {r.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white">{r.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${surface} flex min-h-[26rem] flex-col overflow-hidden ${active ? '' : 'hidden md:flex'}`} aria-label="Percakapan">
        {!active ? <div className="m-auto"><Empty icon={<FiMessageCircle />}>Pilih percakapan untuk membalas.</Empty></div> : (
          <>
            <header className="flex items-center gap-3 border-b border-ink/[0.08] px-3 py-3">
              <button onClick={() => setActive(null)} aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-ink/5 md:hidden"><FiArrowLeft /></button>
              <Avatar name={active.name} size="h-9 w-9" />
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{active.name}</p><p className="truncate font-mono text-[11px] text-ink/45">{active.userId}</p></div>
            </header>
            <div className="max-h-[50vh] min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-ink/[0.02] p-4">
              {!msgs && <p className="text-center text-sm text-ink/50">Memuat…</p>}
              {msgs && !msgs.length && <Empty>Belum ada pesan di percakapan ini.</Empty>}
              {(msgs || []).map((m, i, a) => {
                const mine = m.from === 'developer'; const first = a[i - 1]?.from !== m.from;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'} ${first && i ? 'pt-2' : ''}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${mine ? 'rounded-br-md bg-moss text-white' : 'rounded-bl-md border border-ink/[0.06] bg-card'}`}>
                      {m.deleted ? <i className="opacity-60">Pesan telah dihapus</i> : <span className="whitespace-pre-wrap break-words">{m.text}</span>}
                      <span className={`mt-0.5 block text-right text-[10px] ${mine ? 'text-white/65' : 'text-ink/40'}`}>{hm(m.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={end} />
            </div>
            <form onSubmit={send} className="flex items-end gap-2 border-t border-ink/[0.08] p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={1000} placeholder="Balas sebagai Developer…" aria-label="Balasan"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
                className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-2xl border border-ink/10 bg-paper px-4 py-2.5 text-sm transition focus-visible:border-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/30" />
              <button type="submit" disabled={!text.trim() || busy} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-moss text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-40"><FiSend /></button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}