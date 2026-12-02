'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { FiArrowLeft, FiSend } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { everyVisible } from '@/lib/visible';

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
    <div className="grid gap-4 md:grid-cols-[18rem_minmax(0,1fr)]">
      <section className={`rounded-2xl border border-ink/10 bg-card ${active ? 'hidden md:block' : ''}`}>
        <h2 className="border-b border-ink/10 px-4 py-3 text-sm font-semibold">Pesan pengguna {unreadAll > 0 && <span className="ml-1 rounded-full bg-emerald-500 px-1.5 text-[11px] text-white">{unreadAll}</span>}</h2>
        {!rows && <p className="p-6 text-center text-sm text-ink/50">Memuat…</p>}
        {rows && !rows.length && <p className="p-6 text-center text-sm text-ink/50">Belum ada pesan masuk.</p>}
        <ul className="max-h-[60vh] overflow-y-auto p-1.5">
          {(rows || []).map((r) => (
            <li key={r.contactId}>
              <button onClick={() => setActive(r)} aria-current={active?.contactId === r.contactId} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${active?.contactId === r.contactId ? 'bg-moss/10' : 'hover:bg-ink/5'}`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-moss/15 font-semibold text-moss">{r.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2"><span className={`truncate text-sm ${r.unread ? 'font-semibold' : 'font-medium'}`}>{r.name}</span>{r.last && <span className="shrink-0 text-[10px] text-ink/40">{ago(r.last.createdAt)}</span>}</span>
                  <span className="flex items-center gap-1 text-xs text-ink/55"><span className="min-w-0 flex-1 truncate">{r.last ? `${r.last.mine ? 'Kamu: ' : ''}${r.last.text}` : ''}</span>{r.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white">{r.unread}</span>}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={`flex min-h-[24rem] flex-col rounded-2xl border border-ink/10 bg-card ${active ? '' : 'hidden md:flex'}`}>
        {!active ? <p className="m-auto p-6 text-sm text-ink/50">Pilih percakapan untuk membalas.</p> : (
          <>
            <header className="flex items-center gap-2 border-b border-ink/10 px-3 py-2.5">
              <button onClick={() => setActive(null)} aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-ink/5 md:hidden"><FiArrowLeft /></button>
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{active.name}</p><p className="truncate text-xs text-ink/45">ID: {active.userId}</p></div>
            </header>
            <div className="max-h-[50vh] min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
              {!msgs && <p className="text-center text-sm text-ink/50">Memuat…</p>}
              {(msgs || []).map((m) => {
                const mine = m.from === 'developer';
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-md bg-moss text-white' : 'rounded-bl-md bg-ink/[0.06]'}`}>
                      {m.deleted ? <i className="opacity-60">Pesan telah dihapus</i> : <span className="whitespace-pre-wrap break-words">{m.text}</span>}
                      <span className={`mt-0.5 block text-right text-[10px] ${mine ? 'text-white/60' : 'text-ink/40'}`}>{hm(m.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={end} />
            </div>
            <form onSubmit={send} className="flex items-end gap-2 border-t border-ink/10 p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={1000} placeholder="Balas sebagai Developer…" aria-label="Balasan"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
                className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-xl border border-ink/15 bg-paper px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss" />
              <button type="submit" disabled={!text.trim() || busy} aria-label="Kirim" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 disabled:opacity-40"><FiSend /></button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
