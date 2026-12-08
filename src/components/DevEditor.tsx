'use client';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { FiArrowLeft, FiCopy, FiDownload, FiFilePlus, FiFileText, FiSave, FiTrash2, FiUpload } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { Empty, Pill, danger, ghost, surface } from './DevUi';

// Editor teks: catatan, snippet, dan draf. Tersimpan di browser ini (localStorage); gunakan Unduh untuk mencadangkan.
type Doc = { id: string; name: string; text: string; updatedAt: string };
const KEY = 'dev-editor-v1';
const MAX_BYTES = 1_000_000;
const uid = () => Math.random().toString(36).slice(2, 10);
const load = (): Doc[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(v)) return v; } catch {} return []; };
const store = (d: Doc[]) => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };
const ext = (n: string) => (n.includes('.') ? n.split('.').pop()!.toLowerCase() : 'txt');
const WELCOME: Doc = { id: 'welcome', name: 'catatan.md', updatedAt: new Date().toISOString(), text: '# Catatan developer\n\nTulis apa saja di sini: snippet, daftar tugas, atau draf pengumuman.\n\n- Ctrl/Cmd + S untuk menyimpan\n- Tab untuk indentasi\n- Unduh untuk mencadangkan file\n' };

export default function DevEditor() {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [id, setId] = useState('');
  const [name, setName] = useState(''); const [text, setText] = useState('');
  const [pos, setPos] = useState({ ln: 1, col: 1 });
  const ta = useRef<HTMLTextAreaElement>(null); const gutter = useRef<HTMLPreElement>(null); const file = useRef<HTMLInputElement>(null);

  useEffect(() => { const l = load(); const v = l.length ? l : [WELCOME]; setDocs(v); }, []);
  const cur = docs?.find((d) => d.id === id) || null;
  const dirty = !!cur && (cur.name !== name || cur.text !== text);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const persist = (next: Doc[]) => { if (!store(next)) { toast.error('Penyimpanan browser penuh. Unduh file lalu hapus yang tidak dipakai.'); return false; } setDocs(next); return true; };
  const guard = () => !dirty || confirm('Perubahan belum disimpan. Tinggalkan file ini?');
  const open = (d: Doc) => { if (d.id === id || !guard()) return; setId(d.id); setName(d.name); setText(d.text); setPos({ ln: 1, col: 1 }); };
  const close = () => { if (guard()) setId(''); };

  function create(n = 'baru.md', t = '') {
    if (!docs || !guard()) return;
    const d: Doc = { id: uid(), name: n, text: t, updatedAt: new Date().toISOString() };
    if (persist([d, ...docs])) { setId(d.id); setName(d.name); setText(d.text); setTimeout(() => ta.current?.focus(), 0); }
  }
  function save() {
    if (!docs || !cur) return;
    const n = name.trim() || 'tanpa-judul.txt';
    if (new Blob([text]).size > MAX_BYTES) return toast.error('File terlalu besar (maksimal 1 MB).');
    if (persist(docs.map((d) => (d.id === cur.id ? { ...d, name: n, text, updatedAt: new Date().toISOString() } : d)))) { setName(n); toast.success('Tersimpan.'); }
  }
  function remove() {
    if (!docs || !cur || !confirm(`Hapus "${cur.name}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    if (persist(docs.filter((d) => d.id !== cur.id))) { setId(''); toast.success('File dihapus.'); }
  }
  const copy = () => navigator.clipboard?.writeText(text).then(() => toast.success('Teks disalin.'), () => toast.error('Gagal menyalin.'));
  function download() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name.trim() || 'tanpa-judul.txt'; a.click(); URL.revokeObjectURL(a.href);
  }
  function importFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (f.size > MAX_BYTES) return toast.error('File terlalu besar (maksimal 1 MB).');
    const r = new FileReader(); r.onload = () => create(f.name, String(r.result || '')); r.onerror = () => toast.error('Gagal membaca file.'); r.readAsText(f);
  }

  function track() { const el = ta.current; if (!el) return; const b = el.value.slice(0, el.selectionStart); setPos({ ln: b.split('\n').length, col: b.length - b.lastIndexOf('\n') }); }
  function keys(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const el = e.currentTarget; el.setRangeText('  ', el.selectionStart, el.selectionEnd, 'end'); setText(el.value); }
  }
  const nums = useMemo(() => Array.from({ length: text.split('\n').length }, (_, i) => i + 1).join('\n'), [text]);
  const words = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);

  if (!docs) return null;
  return (
    <div className="grid gap-4 md:grid-cols-[17rem_minmax(0,1fr)]">
      <section className={`${surface} overflow-hidden ${cur ? 'hidden md:block' : ''}`} aria-label="Daftar file">
        <div className="flex items-center gap-2 border-b border-ink/[0.08] px-4 py-3">
          <h2 className="mr-auto text-sm font-semibold">File <span className="font-normal text-ink/45">({docs.length})</span></h2>
          <button onClick={() => file.current?.click()} aria-label="Impor file" title="Impor file" className={`${ghost} !h-8 !w-8 !p-0`}><FiUpload /></button>
          <button onClick={() => create()} aria-label="File baru" title="File baru" className="grid h-8 w-8 place-items-center rounded-xl bg-moss text-white transition hover:brightness-110 active:scale-95"><FiFilePlus /></button>
          <input ref={file} type="file" hidden accept=".txt,.md,.json,.js,.ts,.tsx,.jsx,.css,.html,.env,.yml,.yaml,.sh,.sql,.csv,text/*" onChange={importFile} />
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-2">
          {docs.map((d) => (
            <li key={d.id}>
              <button onClick={() => open(d)} aria-current={d.id === id} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${d.id === id ? 'bg-moss/10' : 'hover:bg-ink/5'}`}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink/[0.05] text-ink/55"><FiFileText /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.name}</span><span className="text-xs text-ink/45">{ago(d.updatedAt)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${surface} flex min-h-[28rem] flex-col overflow-hidden ${cur ? '' : 'hidden md:flex'}`} aria-label="Editor">
        {!cur ? <div className="m-auto"><Empty icon={<FiFileText />}>Pilih file atau buat yang baru.</Empty></div> : (
          <>
            <header className="flex flex-wrap items-center gap-2 border-b border-ink/[0.08] px-3 py-2.5">
              <button onClick={close} aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-ink/5 md:hidden"><FiArrowLeft /></button>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Nama file" className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1.5 text-sm font-medium outline-none transition hover:bg-ink/5 focus:bg-ink/5 focus-visible:ring-2 focus-visible:ring-moss/40" />
              <Pill tone={dirty ? 'warn' : 'ok'}>{dirty ? 'Belum disimpan' : 'Tersimpan'}</Pill>
              <button onClick={save} disabled={!dirty} className="btn flex items-center gap-2 !py-1.5"><FiSave />Simpan</button>
              <button onClick={copy} aria-label="Salin teks" title="Salin" className={`${ghost} !h-9 !w-9 !p-0`}><FiCopy /></button>
              <button onClick={download} aria-label="Unduh file" title="Unduh" className={`${ghost} !h-9 !w-9 !p-0`}><FiDownload /></button>
              <button onClick={remove} aria-label="Hapus file" title="Hapus" className={`${danger} !h-9 !w-9 !p-0`}><FiTrash2 /></button>
            </header>
            <div className="relative flex min-h-0 flex-1 bg-paper/50 font-mono text-[13px] leading-6">
              <pre ref={gutter} aria-hidden className="w-12 shrink-0 select-none overflow-hidden border-r border-ink/[0.08] py-3 pr-3 text-right text-ink/35">{nums}</pre>
              <textarea ref={ta} value={text} onChange={(e) => { setText(e.target.value); track(); }} onKeyDown={keys} onKeyUp={track} onClick={track}
                onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
                wrap="off" spellCheck={false} aria-label="Isi file" className="h-[55vh] min-h-[16rem] w-full flex-1 resize-none whitespace-pre bg-transparent px-4 py-3 outline-none" />
            </div>
            <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/[0.08] px-4 py-2 text-xs text-ink/50">
              <span>Baris {pos.ln}, Kolom {pos.col}</span><span>{text.length.toLocaleString('id-ID')} karakter</span><span>{words.toLocaleString('id-ID')} kata</span>
              <span className="ml-auto font-mono uppercase">{ext(name)}</span>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}