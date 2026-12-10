'use client';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FiTerminal, FiTrash2 } from 'react-icons/fi';
import { ghost, surface } from './DevUi';

// Konsol developer: mengirim perintah ke /api/dev/terminal yang hanya menjalankan perintah dalam daftar putih (bukan shell).
type Line = { k: 'in' | 'out' | 'err' | 'sys'; t: string };
const COMMANDS = ['help', 'status', 'mem', 'env', 'date', 'whoami', 'echo', 'maint', 'stats', 'db', 'online', 'users', 'user', 'kick', 'deluser', 'ws', 'tasks', 'announce', 'clear'];
const PROMPT = 'dev@todoflow:~$';
const BANNER: Line[] = [{ k: 'sys', t: 'Konsol Developer TodoFlow. Ketik help untuk melihat perintah.' }];
const COLOR: Record<Line['k'], string> = { in: 'text-zinc-100', out: 'text-zinc-300', err: 'text-rose-400', sys: 'text-zinc-500' };

export default function DevTerminal() {
  const [lines, setLines] = useState<Line[]>(BANNER);
  const [cmd, setCmd] = useState('');
  const [busy, setBusy] = useState(false);
  const hist = useRef<string[]>([]); const pos = useRef(-1);
  const input = useRef<HTMLInputElement>(null); const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lines, busy]);
  useEffect(() => { input.current?.focus(); }, []);

  const push = (...l: Line[]) => setLines((v) => [...v, ...l].slice(-500));

  async function run(e: FormEvent) {
    e.preventDefault();
    const c = cmd.trim(); if (!c || busy) return;
    setCmd(''); pos.current = -1;
    if (hist.current[0] !== c) hist.current.unshift(c);
    push({ k: 'in', t: `${PROMPT} ${c}` });
    if (c === 'clear') { setLines([]); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/dev/terminal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cmd: c }) });
      if (r.status === 403) { window.location.href = '/developer/login'; return; }
      const d = await r.json().catch(() => ({}));
      push({ k: r.ok && d.ok !== false ? 'out' : 'err', t: d.output || d.error || 'Tidak ada keluaran.' });
    } catch { push({ k: 'err', t: 'Koneksi bermasalah. Coba lagi.' }); }
    setBusy(false); input.current?.focus();
  }

  function keys(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp') { e.preventDefault(); if (pos.current < hist.current.length - 1) setCmd(hist.current[++pos.current]); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); pos.current > 0 ? setCmd(hist.current[--pos.current]) : (pos.current = -1, setCmd('')); }
    else if (e.key === 'Tab') { e.preventDefault(); const m = COMMANDS.filter((x) => x.startsWith(cmd.trim())); if (cmd.trim() && m.length === 1) setCmd(m[0] + ' '); else if (m.length > 1) push({ k: 'sys', t: m.join('   ') }); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); setLines([]); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'c') { e.preventDefault(); if (cmd) push({ k: 'in', t: `${PROMPT} ${cmd}^C` }); setCmd(''); }
  }

  return (
    <div className="space-y-3">
      <section className={`${surface} overflow-hidden !border-zinc-800 !bg-[#0c100f]`} aria-label="Terminal" onClick={() => input.current?.focus()}>
        <header className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2.5 text-xs text-zinc-400">
          <FiTerminal />
          <span className="mr-auto font-medium text-zinc-300">Konsol</span>
          <span className="flex items-center gap-1.5"><i className={`h-1.5 w-1.5 rounded-full ${busy ? 'bg-amber-400 motion-safe:animate-pulse' : 'bg-emerald-400'}`} />{busy ? 'menjalankan…' : 'siap'}</span>
          <button onClick={(e) => { e.stopPropagation(); setLines([]); input.current?.focus(); }} className="ml-2 flex items-center gap-1.5 rounded-md px-2 py-1 transition hover:bg-white/10 hover:text-zinc-100"><FiTrash2 />Bersihkan</button>
        </header>
        <div className="h-[55vh] min-h-[18rem] overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed" role="log" aria-live="polite">
          {lines.map((l, i) => <pre key={i} className={`whitespace-pre-wrap break-words ${COLOR[l.k]}`}>{l.t}</pre>)}
          <form onSubmit={run} className="flex items-center gap-2">
            <label htmlFor="term-in" className="shrink-0 text-emerald-400">{PROMPT}</label>
            <input id="term-in" ref={input} value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={keys} disabled={busy} maxLength={200} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-zinc-100 caret-emerald-400 outline-none placeholder:text-zinc-600 disabled:opacity-60" placeholder={lines.length > 1 ? '' : 'help'} />
          </form>
          <div ref={end} />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 text-xs text-ink/55">
        <span>Perintah cepat:</span>
        {COMMANDS.filter((c) => c !== 'echo').map((c) => <button key={c} className={`${ghost} !px-2.5 !py-1 font-mono text-xs`} onClick={() => { setCmd(c); input.current?.focus(); }}>{c}</button>)}
        <span className="ml-auto hidden sm:inline">↑↓ riwayat · Tab lengkapi · Ctrl+L bersihkan</span>
      </div>
    </div>
  );
}