'use client';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FiPlus, FiTrash2, FiCopy, FiCheck, FiEdit2, FiSearch, FiX,
  FiColumns, FiBarChart2, FiCalendar, FiPieChart, FiTarget, FiRepeat, FiGitMerge,
  FiMessageSquare, FiLayers, FiActivity, FiAlertCircle, FiSun, FiCheckCircle,
  FiChevronLeft, FiChevronRight, FiGlobe, FiLock, FiRefreshCw, FiUser, FiUsers, FiZap, FiShare2, FiTag } from 'react-icons/fi';
import DateField from './DateField';
import Hero from './Hero';
import Members, { type M } from './Members';
import Select from './Select';
import TaskCard from './TaskCard';
import Timeline from './Timeline';
import Calendar from './Calendar';
import Report from './Report';
import Chat, { CHAT_EVENT } from './Chat';
import Workload from './Workload';
import Goals from './Goals';
import Habits from './Habits';
import Dependencies from './Dependencies';
import Agenda from './Agenda';
import FocusMode from './FocusMode';
import AiPlanner from './AiPlanner';
import DataTools from './DataTools';
import { confetti } from '@/lib/confetti';
import { labelTone, parseLabels } from '@/lib/taskx';
import { RESYNC_EVENT } from './PresenceBeacon';
import type { Ev } from '@/lib/types';
import { COLS, type T } from './t';

type Props = { ws: { id: string; name: string; type: string; code: string; visibility?: string; description?: string }; init: T[]; me: string; isAdmin: boolean; view?: string; find?: string };
type QF = 'all' | 'active' | 'late' | 'today' | 'done';

const VIEWS = [
  ['board', 'Papan', FiColumns],
  ['timeline', 'Timeline', FiBarChart2],
  ['calendar', 'Kalender', FiCalendar],
  ['goals', 'Target', FiTarget], // Goals Tracker: target yang ingin dicapai
  ['habits', 'Kebiasaan', FiRepeat], // Habit Tracker: kebiasaan hari ini
  ['workload', 'Beban', FiUsers], // Team Workload: distribusi pekerjaan
  ['deps', 'Urutan', FiGitMerge], // Task Dependency: urutan pekerjaan
  ['agenda', 'Agenda', FiZap], // Smart Scheduling: agenda terdekat
  ['report', 'Laporan', FiPieChart],
  ['chat', 'Chat', FiMessageSquare], // khusus grup tim
] as const;
const VIEW_TITLE: Record<string, string> = { goals: 'Goals Tracker', habits: 'Habit Tracker', workload: 'Team Workload', deps: 'Task Dependency', agenda: 'Smart Scheduling' };
const teamOnly = (k: string) => k === 'chat';

// Penanda warna per kolom (urutan mengikuti COLS)
const DOTS = ['bg-ink/30', 'bg-accent', 'bg-moss'];

const field =
  'rounded-xl border border-ink/10 bg-ink/5 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-ink/40 hover:border-ink/20 focus:border-moss focus:ring-4 focus:ring-moss/15';

const PRIOS = [
  { value: 'low', label: 'Rendah' },
  { value: 'med', label: 'Sedang' },
  { value: 'high', label: 'Tinggi' },
];
const PFILTER = [
  { value: '', label: 'Semua' },
  { value: 'high', label: 'Tinggi' },
  { value: 'med', label: 'Sedang' },
  { value: 'low', label: 'Rendah' },
];
const SORTS = [
  { value: '', label: 'Urutan awal' },
  { value: 'due', label: 'Tenggat terdekat' },
  { value: 'prio', label: 'Prioritas tertinggi' },
  { value: 'title', label: 'Judul A–Z' },
];
const RANK: Record<string, number> = { low: 1, med: 2, high: 3 };

const pad = (n: number) => String(n).padStart(2, '0');
// Tanggal lokal (bukan UTC) supaya "hari ini" benar untuk WIB
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default function Board({ ws, init, me, isAdmin, view: v0, find }: Props) {
  const r = useRouter();
  const team = ws.type === 'team';
  const [tasks, setTasks] = useState(init);
  const [view, setView] = useState<string>(VIEWS.some(([k]) => k === v0 && (!teamOnly(k) || ws.type === 'team')) ? (v0 as string) : 'board');
  const [unread, setUnread] = useState(0); // pesan chat baru saat tab Chat tidak dibuka
  const viewRef = useRef('board');
  const [title, setTitle] = useState('');
  const [pr, setPr] = useState('med');
  const [due, setDue] = useState('');
  const [as, setAs] = useState('');
  const [ms, setMs] = useState<M[]>([]);
  const [q, setQ] = useState(find || ''); // ?find= dari pencarian cepat / halaman Hari Ini
  const [lf, setLf] = useState(''); // filter label
  const [who, setWho] = useState<string | null>(null); // filter anggota (dari tampilan Beban)
  const [focusId, setFocusId] = useState<string | null>(null); // tugas yang sedang dalam mode fokus
  const [aiOpen, setAiOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [mine, setMine] = useState(false);
  const [qf, setQf] = useState<QF>('all'); // filter cepat dari kartu statistik
  const [pf, setPf] = useState(''); // filter prioritas
  const [sort, setSort] = useState('');
  const [folded, setFolded] = useState<string[]>([]); // kolom yang dilipat (desktop)
  const [evs, setEvs] = useState<Ev[]>([]);
  const [tick, setTick] = useState(0);
  const [live, setLive] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [tried, setTried] = useState(false); // sudah coba kirim form dengan isian kosong
  const [shake, setShake] = useState(false); // getar form saat isian kosong
  const [col, setCol] = useState<string>(COLS[0][0]); // kolom aktif di mobile
  const [dir, setDir] = useState(1); // arah geser kolom di mobile
  const swipe = useRef<[number, number] | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [ren, setRen] = useState(false); // modal ganti nama
  const [name, setName] = useState('');
  const [gVis, setGVis] = useState<'public' | 'private'>('private');
  const [desc, setDesc] = useState('');
  const [regen, setRegen] = useState(false);
  const [renErr, setRenErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [visNow, setVisNow] = useState<'public' | 'private'>(ws.visibility === 'public' ? 'public' : 'private'); // visibilitas yang ditampilkan (langsung berubah saat diklik)
  const [visBusy, setVisBusy] = useState(false);
  const [drag, setDrag] = useState<string | null>(null); // id tugas yang sedang di-drag
  const [over, setOver] = useState<string | null>(null); // kolom yang sedang disorot saat drag
  const [leaving, setLeaving] = useState<string[]>([]); // tugas yang sedang animasi keluar

  const url = `/api/workspaces/${ws.id}/tasks`;
  const logUrl = `/api/workspaces/${ws.id}/log`;
  const loadLog = useCallback(async () => { try { const x = await fetch(logUrl); if (x.ok) setEvs(await x.json()); } catch {} }, [logUrl]);
  const gone = useCallback(() => { r.push('/dashboard'); r.refresh(); }, [r]);
  const load = useCallback(async () => {
    try {
      const x = await fetch(url);
      if (x.ok) setTasks(await x.json());
      else if (x.status === 403) { toast.warning('Kamu tidak lagi menjadi anggota grup ini.'); gone(); }
    } catch {} // offline: biarkan data terakhir tampil, OfflineNotice sudah memberi tahu
  }, [url, gone]);

  // Real-time lewat SSE; polling 30 detik sebagai cadangan
  useEffect(() => {
    const es = new EventSource(`/api/workspaces/${ws.id}/events`); let opened = false;
    // Tersambung lagi setelah putus: muat ulang tugas, log, dan chat (kejadian selama terputus tidak diulang oleh server)
    es.onopen = () => { setLive(true); if (opened) { load(); loadLog(); window.dispatchEvent(new Event(RESYNC_EVENT)); } opened = true; };
    es.onerror = () => setLive(false);
    es.onmessage = (e) => {
      if (e.data === 'ping') return;
      if (e.data.startsWith('chat')) { // chat+{json} / chat-{id}: teruskan ke komponen Chat, tanpa memuat ulang tugas
        window.dispatchEvent(new CustomEvent(CHAT_EVENT, { detail: e.data }));
        if (e.data.startsWith('chat+') && viewRef.current !== 'chat') { try { if (JSON.parse(e.data.slice(5)).userId !== me) setUnread((n) => n + 1); } catch {} }
        return;
      }
      if (e.data === 'presence') { setTick((t) => t + 1); return; } // hanya muat ulang daftar anggota (status online)
      if (e.data === 'log') { loadLog(); return; }
      load();
      if (e.data === 'members' || e.data === 'ws') { setTick((t) => t + 1); r.refresh(); }
    };
    const stop = everyVisible(load, 30000); // cadangan bila SSE terputus; berhenti saat tab disembunyikan
    return () => { es.close(); stop(); };
  }, [ws.id, load, loadLog, r, me]);
  useEffect(() => { viewRef.current = view; if (view === 'chat') setUnread(0); }, [view]);
  // Beri tahu NotifyCenter grup mana yang chat-nya sedang dibuka (tidak perlu toast/suara keras untuk grup ini)
  useEffect(() => {
    if (view === 'chat') document.body.dataset.gchat = ws.id; else delete document.body.dataset.gchat;
    return () => { delete document.body.dataset.gchat; };
  }, [view, ws.id]);
  useEffect(() => { loadLog(); }, [loadLog]);
  useEffect(() => { setVisNow(ws.visibility === 'public' ? 'public' : 'private'); }, [ws.visibility]);
  useEffect(() => {
    if (team) fetch(`/api/workspaces/${ws.id}/members`).then((x) => (x.ok ? x.json() : [])).then(setMs);
  }, [ws.id, team, tick]);

  useEffect(() => {
    if (!ren) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setRen(false); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [ren]);

  // Pintasan keyboard: "/" cari, "n" tugas baru (diabaikan saat mengetik)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || ren) return;
      const el = e.target as HTMLElement;
      if (el.closest('input,textarea,select,[contenteditable="true"],[role=listbox]')) return;
      if (e.key === '/') { e.preventDefault(); setView('board'); searchRef.current?.focus(); }
      else if (e.key === 'n') { e.preventDefault(); titleRef.current?.focus(); titleRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [ren]);


  // Semua isian wajib diisi; kalau ada yang kosong, request tidak dijalankan
  const missing = [!title.trim() && 'judul', !due && 'tenggat', team && !as && 'penanggung jawab'].filter(Boolean) as string[];
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missing.length) {
      toast.warning(`Lengkapi dulu: ${missing.join(', ')}.`);
      setTried(true);
      setShake(false);
      requestAnimationFrame(() => setShake(true)); // mulai ulang animasi getar
      return;
    }
    // Ketik #label di judul untuk memberi label, mis. "Desain logo #branding #urgent"
    const tags = [...title.matchAll(/(^|\s)#([\p{L}\p{N}_-]{1,20})/gu)].map((m) => m[2]);
    const clean = title.replace(/(^|\s)#[\p{L}\p{N}_-]{1,20}/gu, ' ').replace(/\s+/g, ' ').trim() || title.trim();
    const x = await fetch(url, { method: 'POST', body: JSON.stringify({ title: clean, priority: pr, due, assignee: team ? as : me, labels: tags }) });
    if (!x.ok) { const m = (await x.json().catch(() => ({}))).error || 'Gagal menambah tugas'; setErr(m); toast.error(m); return; }
    toast.success('Tugas ditambahkan.');
    setErr(''); setTitle(''); setDue(''); setAs(''); setTried(false); setShake(false); load();
  };
  const failed = () => { toast.error('Perubahan gagal disimpan. Data dimuat ulang.'); load(); };
  const patch = (id: string, p: Partial<T>) => {
    if (p.status === 'done' && tasks.find((x) => x.id === id)?.status !== 'done') confetti(); // rayakan tugas selesai
    setTasks((t) => t.map((x) => (x.id === id ? { ...x, ...p } : x)));
    fetch('/api/tasks/' + id, { method: 'PATCH', body: JSON.stringify(p) }).then((r) => { if (!r.ok) failed(); }).catch(failed);
  };
  // Animasi keluar dulu, baru dihapus dari state
  const del = (id: string) => {
    setLeaving((l) => [...l, id]);
    setTimeout(() => {
      setTasks((t) => t.filter((x) => x.id !== id));
      setLeaving((l) => l.filter((x) => x !== id));
    }, 220);
    fetch('/api/tasks/' + id, { method: 'DELETE' }).then((r) => { if (!r.ok) failed(); }).catch(failed);
  };
  const timer = async (id: string, action: 'start' | 'stop') => {
    try { await fetch(`/api/tasks/${id}/timer`, { method: 'POST', body: JSON.stringify({ action }) }); } catch { toast.error('Koneksi bermasalah.'); }
    load();
  };
  const send = (method: string, body: object) => fetch(logUrl, { method, body: JSON.stringify(body) }).then(loadLog);
  const nameOf = (u: string) => (u === me ? 'Kamu' : ms.find((m) => m.userId === u)?.name || 'Anggota');
  const tpls = evs.filter((e) => e.type === 'template');
  const openRename = () => { setName(ws.name); setDesc(ws.description || ''); setGVis(ws.visibility === 'public' ? 'public' : 'private'); setRenErr(''); setRen(true); };
  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setSaving(true); setRenErr('');
    const x = await fetch('/api/workspaces/' + ws.id, { method: 'PATCH', body: JSON.stringify({ name: n, description: desc, visibility: gVis }) });
    setSaving(false);
    if (!x.ok) { const m = (await x.json().catch(() => ({}))).error || 'Gagal menyimpan pengaturan'; setRenErr(m); toast.error(m); return; }
    toast.success('Pengaturan grup disimpan.');
    setRen(false); r.refresh();
  };
  // Ganti Privat/Publik langsung dari header. Mengirim name & description juga agar bentuknya sama dengan simpan pengaturan.
  const setVisibility = async (v: 'public' | 'private') => {
    if (!isAdmin || visBusy || v === visNow) return;
    const prev = visNow;
    setVisNow(v); setVisBusy(true);
    try {
      const x = await fetch('/api/workspaces/' + ws.id, { method: 'PATCH', body: JSON.stringify({ name: ws.name, description: ws.description || '', visibility: v }) });
      if (!x.ok) { const m = (await x.json().catch(() => ({}))).error || 'Gagal mengubah visibilitas'; setVisNow(prev); toast.error(m); }
      else { toast.success(v === 'public' ? 'Grup kini publik: tampil di Jelajahi.' : 'Grup kini privat: hanya bisa dimasuki dengan ID.'); r.refresh(); }
    } catch { setVisNow(prev); toast.error('Koneksi bermasalah.'); }
    setVisBusy(false);
  };
  const regenCode = async () => {
    if (!confirm('Buat ID baru? ID lama tidak bisa dipakai lagi untuk bergabung (anggota yang sudah masuk tidak terpengaruh).')) return;
    setRegen(true);
    const x = await fetch('/api/workspaces/' + ws.id, { method: 'PATCH', body: JSON.stringify({ regenCode: true }) });
    setRegen(false);
    if (!x.ok) { const m = (await x.json().catch(() => ({}))).error || 'Gagal membuat ID baru'; setRenErr(m); toast.error(m); return; }
    toast.success('ID tim baru dibuat. ID lama tidak berlaku lagi.');
    setRen(false); r.refresh();
  };
  const remove = async () => {
    if (!confirm('Hapus tim beserta semua tugasnya?')) return;
    const x = await fetch('/api/workspaces/' + ws.id, { method: 'DELETE' });
    if (x.ok) { toast.success('Tim dihapus beserta semua tugasnya.'); gone(); } else { const m = (await x.json().catch(() => ({}))).error || 'Gagal menghapus tim'; setErr(m); toast.error(m); }
  };
  const copyInvite = () => {
    navigator.clipboard.writeText(`${location.origin}/join/${ws.code}`);
    toast.success('Tautan undangan disalin. Bagikan ke calon anggota.');
    setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500);
  };
  const copy = () => {
    navigator.clipboard.writeText(ws.code);
    toast.success('ID tim disalin ke papan klip.');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const today = localIso(new Date());
  const doneKey = COLS[COLS.length - 1][0] as string; // kolom terakhir = selesai

  // Statistik (dari semua tugas, tidak terpengaruh filter)
  const doneN = tasks.filter((t) => t.status === doneKey).length;
  const lateN = tasks.filter((t) => t.status !== doneKey && !!t.due && t.due < today).length;
  const todayN = tasks.filter((t) => t.status !== doneKey && t.due === today).length;
  const activeN = tasks.length - doneN;
  const pct = tasks.length ? Math.round((doneN / tasks.length) * 100) : 0;

  const stats: { k: QF; label: string; n: number; Ic: typeof FiLayers; tone: string }[] = [
    { k: 'all', label: 'Total', n: tasks.length, Ic: FiLayers, tone: 'text-ink/70 bg-ink/5' },
    { k: 'active', label: 'Aktif', n: activeN, Ic: FiActivity, tone: 'text-moss bg-moss/10' },
    { k: 'late', label: 'Terlambat', n: lateN, Ic: FiAlertCircle, tone: 'text-rose-500 bg-rose-500/10' },
    { k: 'today', label: 'Hari ini', n: todayN, Ic: FiSun, tone: 'text-accent bg-accent/10' },
    { k: 'done', label: 'Selesai', n: doneN, Ic: FiCheckCircle, tone: 'text-moss bg-moss/10' },
  ];

  const matchQf = (t: T) =>
    qf === 'all' ? true
    : qf === 'active' ? t.status !== doneKey
    : qf === 'late' ? t.status !== doneKey && !!t.due && t.due < today
    : qf === 'today' ? t.status !== doneKey && t.due === today
    : t.status === doneKey;

  const allLabels = [...new Set(tasks.flatMap((t) => parseLabels(t.labels)))].sort((a, b) => a.localeCompare(b));
  const vis = tasks.filter(
    (t) =>
      (!q || t.title.toLowerCase().includes(q.toLowerCase()) || parseLabels(t.labels).some((l) => l.toLowerCase().includes(q.toLowerCase()))) &&
      (!lf || parseLabels(t.labels).includes(lf)) &&
      (who === null || (t.assignee || '') === who) &&
      (!mine || t.assignee === me) &&
      (!pf || t.priority === pf) &&
      matchQf(t),
  );
  const sorter = (a: T, b: T) =>
    sort === 'due' ? (a.due || '9999').localeCompare(b.due || '9999')
    : sort === 'prio' ? (RANK[b.priority] ?? 0) - (RANK[a.priority] ?? 0)
    : sort === 'title' ? a.title.localeCompare(b.title)
    : 0;

  const filtering = !!(q || mine || pf || lf || who !== null || qf !== 'all' || sort);
  const reset = () => { setQ(''); setMine(false); setPf(''); setLf(''); setWho(null); setQf('all'); setSort(''); };

  const tabs = [
    ...COLS.map(([k, l]) => ({ k: k as string, l, n: vis.filter((t) => t.status === k).length })),
    ...(team ? [{ k: 'members', l: 'Anggota', n: ms.length }] : []),
  ];

  // Pindah kolom di mobile sambil mengingat arah geser
  const goCol = (k: string) => {
    setDir(tabs.findIndex((x) => x.k === k) >= tabs.findIndex((x) => x.k === col) ? 1 : -1);
    setCol(k);
  };
  const slide = dir > 0 ? 'm-slide-r' : 'm-slide-l';

  // Drag & drop antar kolom
  const drop = (k: string) => {
    const t = tasks.find((x) => x.id === drag);
    if (t && t.status !== k) patch(t.id, { status: k as T['status'] });
    setDrag(null); setOver(null);
  };

  const toggleFold = (k: string) => setFolded((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  // Lebar kolom di layar besar: kolom terlipat jadi strip tipis, panel anggota lebar tetap
  const cols = [
    ...COLS.map(([k]) => (folded.includes(k as string) ? '4rem' : 'minmax(0,1fr)')),
    ...(team ? ['minmax(0,22rem)'] : []),
  ].join(' ');

  return (
    <>
    {/* Menembus batas lebar container halaman supaya lebih luas */}
    <div className="relative left-1/2 w-screen max-w-[1680px] -translate-x-1/2 space-y-6 px-4 sm:px-6 lg:px-10">
      {/* Hero: identitas tim, jam sekarang, hitung mundur tenggat */}
      <Hero
        name={ws.name}
        team={team}
        live={live}
        tasks={tasks}
        doneKey={doneKey}
        actions={
          team && (
            <>
              <button onClick={copy} className="flex items-center gap-2 rounded-xl bg-card/70 px-3 py-2 text-sm ring-1 ring-ink/10 backdrop-blur transition hover:bg-card active:scale-95">
                {copied ? <FiCheck key="ok" className="a-pop text-moss" /> : <FiCopy className="text-ink/50" />}
                <span className="text-ink/60">ID tim</span> <b>{copied ? 'Tersalin' : ws.code}</b>
              </button>
              <button onClick={copyInvite} title="Salin tautan undangan sekali klik" className="flex items-center gap-2 rounded-xl bg-card/70 px-3 py-2 text-sm ring-1 ring-ink/10 backdrop-blur transition hover:bg-card active:scale-95">
                {linkCopied ? <FiCheck key="ok" className="a-pop text-moss" /> : <FiShare2 className="text-ink/50" />}
                <span className="text-ink/60">{linkCopied ? 'Tautan tersalin' : 'Undang'}</span>
              </button>
              {isAdmin ? (
                /* Pemilik / admin: pengalih Privat <-> Publik */
                <div role="radiogroup" aria-label="Visibilitas grup" aria-busy={visBusy} className="relative grid grid-cols-2 rounded-xl bg-card/70 p-0.5 text-sm ring-1 ring-ink/10">
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-[0.6rem] ring-1 transition-all duration-300 ease-[cubic-bezier(.34,1.4,.64,1)] ${
                      visNow === 'public' ? 'translate-x-full bg-sky-500/15 ring-sky-500/30' : 'bg-amber-500/15 ring-amber-500/30'
                    }`}
                  />
                  {([['private', 'Privat', FiLock], ['public', 'Publik', FiGlobe]] as const).map(([v, l, I]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={visNow === v}
                      disabled={visBusy}
                      onClick={() => setVisibility(v)}
                      title={v === 'public' ? 'Publik: tampil di Jelajahi, siapa pun bisa bergabung' : 'Privat: hanya bisa dimasuki dengan ID'}
                      className={`relative z-10 flex items-center justify-center gap-1.5 rounded-[0.6rem] px-3 py-1.5 font-medium transition-colors duration-200 active:scale-95 disabled:cursor-wait ${
                        visNow === v ? (v === 'public' ? 'text-sky-600 dark:text-sky-300' : 'text-amber-600 dark:text-amber-300') : 'text-ink/50 hover:text-ink'
                      }`}
                    >
                      <I size={14} />{l}
                    </button>
                  ))}
                </div>
              ) : (
                <span className={`a-pop flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium ring-1 backdrop-blur ${visNow === 'public' ? 'bg-sky-500/10 text-sky-600 ring-sky-500/30 dark:text-sky-300' : 'bg-amber-500/10 text-amber-600 ring-amber-500/30 dark:text-amber-300'}`} title={visNow === 'public' ? 'Grup publik: tampil di Jelajahi' : 'Grup privat: hanya bisa dimasuki dengan ID'}>
                  {visNow === 'public' ? <FiGlobe size={14} /> : <FiLock size={14} />}
                  {visNow === 'public' ? 'Publik' : 'Privat'}
                </span>
              )}
              {isAdmin && (
                <>
                  <button onClick={openRename} aria-label="Ubah nama dan pengaturan grup" title="Ubah nama dan pengaturan grup" className="grid h-9 w-9 place-items-center rounded-xl text-ink/60 transition hover:bg-ink/10 hover:text-ink active:scale-90"><FiEdit2 /></button>
                  <button onClick={remove} aria-label="Hapus tim" className="grid h-9 w-9 place-items-center rounded-xl text-rose-500 transition hover:bg-rose-500/10 active:scale-90"><FiTrash2 /></button>
                </>
              )}
            </>
          )
        }
      />

      {/* Kartu statistik: klik untuk memfilter papan */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map(({ k, label, n, Ic, tone }, i) => {
          const on = qf === k;
          return (
            <button
              key={k}
              onClick={() => setQf(on && k !== 'all' ? 'all' : k)}
              aria-pressed={on}
              style={{ animationDelay: `${i * 60}ms` }}
              className={`a-rise group flex items-center gap-3 rounded-2xl border p-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] ${
                on ? 'border-moss/50 bg-moss/10 ring-4 ring-moss/10' : 'border-ink/10 bg-card'
              } ${i === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-110 ${tone}`}>
                <Ic size={18} />
              </span>
              <span className="min-w-0">
                <span key={n} className="a-pop block font-mono text-2xl font-semibold leading-none tabular-nums">{n}</span>
                <span className="mt-1 block truncate text-xs text-ink/50">{label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Progres keseluruhan */}
      {tasks.length > 0 && (
        <div className="a-fade -mt-3 space-y-1.5" aria-label={`${doneN} dari ${tasks.length} tugas selesai`}>
          <div className="flex items-center justify-between text-xs text-ink/50">
            <span>{doneN} dari {tasks.length} tugas selesai</span>
            <span key={pct} className="a-pop font-mono">{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink/5">
            <div className="h-full rounded-full bg-moss transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {err && <p role="alert" className="a-rise rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">{err}</p>}

      {/* Tambah tugas */}
      <form onSubmit={add} className={`grid grid-cols-2 gap-2 rounded-2xl border border-ink/10 bg-ink/[0.03] p-2 transition-colors focus-within:border-moss/30 sm:flex sm:flex-wrap ${shake ? 'a-shake' : ''}`}>
        <div className="relative col-span-2 min-w-0 sm:flex-1 sm:basis-56">
          <input
            ref={titleRef}
            aria-invalid={tried && !title.trim() ? true : undefined}
            className={`w-full min-w-0 rounded-xl bg-transparent px-3 py-2.5 text-base outline-none transition-shadow placeholder:text-ink/40 sm:pr-10 sm:text-[15px] ${tried && !title.trim() ? 'ring-1 ring-rose-500/60' : ''}`}
            placeholder="Tambah tugas baru... (#label)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink/10 bg-ink/5 px-1.5 py-0.5 font-mono text-[10px] text-ink/40 sm:block">N</kbd>
        </div>
        <Select label="Prioritas" value={pr} onChange={setPr} options={PRIOS} />
        <DateField className="col-span-2 sm:col-span-1" invalid={tried && !due} value={due} onChange={setDue} />
        {team && (
          <Select
            className="col-span-2 sm:col-span-1"
            label="Penanggung jawab"
            invalid={tried && !as}
            value={as}
            onChange={setAs}
            options={[{ value: '', label: 'Pilih penanggung jawab' }, ...ms.map((m) => ({ value: m.userId, label: m.name }))]}
          />
        )}
        {/* Folder pribadi: penanggung jawab otomatis dirimu sendiri */}
        {!team && (
          <div
            title="Penanggung jawab: kamu"
            className="col-span-2 flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-moss/30 bg-moss/10 px-3.5 py-3 text-sm font-medium text-moss sm:col-span-1 sm:py-2.5"
          >
            <FiUser size={15} className="shrink-0" />
            <span>Penanggung jawab: Kamu</span>
          </div>
        )}
        <button className="group col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-moss px-4 py-3 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 active:scale-[0.97] sm:col-span-1 sm:py-2.5">
          <FiPlus className="transition-transform duration-300 group-hover:rotate-90" />Tambah
        </button>
      </form>
      {tried && missing.length > 0 && (
        <p role="alert" className="a-rise -mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">Lengkapi dulu: {missing.join(', ')}.</p>
      )}

      {/* Tampilan + pencarian + filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex w-full max-w-full overflow-x-auto rounded-xl bg-ink/5 p-1 sm:w-auto">
            {VIEWS.filter(([k]) => !teamOnly(k) || team).map(([k, l, Ic]) => (
              <button
                key={k}
                onClick={() => setView(k)}
                aria-pressed={view === k}
                aria-label={VIEW_TITLE[k] || l}
                title={VIEW_TITLE[k] || l}
                className={`group flex min-w-[2.6rem] shrink-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-all duration-200 active:scale-95 sm:flex-none sm:py-1.5 ${view === k ? 'bg-moss text-white shadow-sm' : 'text-ink/70 hover:text-ink'}`}
              >
                <Ic size={16} className="transition-transform duration-200 group-hover:scale-110" /><span className="hidden sm:inline">{l}</span>
                {k === 'chat' && unread > 0 && view !== 'chat' && <span className="a-pop grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">{unread > 9 ? '9+' : unread}</span>}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 transition-all duration-300 sm:max-w-sm focus-within:sm:max-w-md">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" size={16} />
            <input
              ref={searchRef}
              className={`${field} w-full pl-10 pr-10 text-base sm:text-sm`}
              placeholder="Cari tugas..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); e.currentTarget.blur(); } }}
            />
            {q ? (
              <button onClick={() => setQ('')} aria-label="Hapus pencarian" className="a-pop absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-ink/40 transition hover:bg-ink/10 hover:text-ink">
                <FiX size={14} />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink/10 bg-ink/5 px-1.5 py-0.5 font-mono text-[10px] text-ink/40 sm:block">/</kbd>
            )}
          </div>
          {team && (
            <button
              onClick={() => setMine(!mine)}
              aria-pressed={mine}
              className={`rounded-xl px-3.5 py-2.5 text-sm transition-all duration-200 active:scale-95 ${mine ? 'bg-moss/10 text-moss ring-1 ring-moss/40' : 'bg-ink/5 text-ink/70 hover:text-ink'}`}
            >
              Tugas saya
            </button>
          )}
          <button onClick={() => setAiOpen(true)} title="Asisten AI (Gemini): pecah tujuan jadi tugas" className="flex items-center gap-1.5 rounded-xl bg-moss/10 px-3.5 py-2.5 text-sm font-medium text-moss ring-1 ring-moss/25 transition hover:bg-moss/20 active:scale-95"><FiZap size={15} /><span className="hidden sm:inline">Asisten AI</span></button>
          <DataTools wid={ws.id} wsName={ws.name} tasks={tasks} nameOf={nameOf} onImported={load} />
        </div>

        {view === 'board' && allLabels.length > 0 && (
          <div className="a-fade flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter label">
            <FiTag size={13} className="text-ink/40" aria-hidden />
            {allLabels.map((l) => (
              <button key={l} onClick={() => setLf(lf === l ? '' : l)} aria-pressed={lf === l} className={`rounded-full px-2.5 py-1 text-xs font-medium transition active:scale-95 ${lf === l ? 'bg-moss text-white shadow-sm' : labelTone(l) + ' hover:brightness-95'}`}>{l}</button>
            ))}
          </div>
        )}
        {view === 'board' && (
          <div className="a-fade flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink/50">Prioritas</span>
            <div className="flex flex-wrap gap-1.5">
              {PFILTER.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setPf(o.value)}
                  aria-pressed={pf === o.value}
                  className={`rounded-full px-3 py-1.5 text-xs transition-all duration-200 active:scale-95 ${pf === o.value ? 'bg-moss text-white shadow-sm' : 'bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink'}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <span className="ml-1 text-xs text-ink/50">Urutkan</span>
            <Select compact label="Urutkan" value={sort} onChange={setSort} options={SORTS} />
            {who !== null && (
              <button onClick={() => setWho(null)} className="a-pop flex items-center gap-1 rounded-full bg-moss/10 px-3 py-1.5 text-xs font-medium text-moss ring-1 ring-moss/30 transition hover:bg-moss/20 active:scale-95">{who ? nameOf(who) : 'Belum ditugaskan'}<FiX size={12} /></button>
            )}
            <div className="ml-auto flex items-center gap-3">
              <span key={vis.length} className="a-pop text-xs text-ink/50">{vis.length} dari {tasks.length} tugas</span>
              {filtering && (
                <button onClick={reset} className="a-pop flex items-center gap-1 rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20 active:scale-95">
                  <FiX size={12} />Reset
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* key={view}: konten dimasukkan ulang dengan animasi setiap pindah tampilan */}
      <div key={view} className="a-rise">
        {view === 'timeline' && <Timeline tasks={vis} />}
        {view === 'calendar' && <Calendar tasks={vis} />}
        {view === 'goals' && <Goals wid={ws.id} me={me} isAdmin={isAdmin} evs={evs} tasks={tasks} today={today} nameOf={nameOf} onChange={loadLog} />}
        {view === 'habits' && <Habits wid={ws.id} me={me} evs={evs} onChange={loadLog} />}
        {view === 'workload' && <Workload tasks={tasks} ms={team ? ms : [{ userId: me, name: 'Saya', email: '', role: 'admin' }]} events={evs} today={today} me={me} onPick={(id) => { setWho(id); setView('board'); }} />}
        {view === 'deps' && <Dependencies wid={ws.id} tasks={tasks} evs={evs} today={today} onChange={loadLog} onOpen={(t) => { setQ(t.title); setView('board'); }} />}
        {view === 'agenda' && <Agenda tasks={tasks} evs={evs} me={me} team={team} today={today} onOpen={(t) => { setQ(t.title); setView('board'); }} />}
        {view === 'chat' && team && <Chat wid={ws.id} me={me} isAdmin={isAdmin} ms={ms} />}
        {view === 'report' && <Report events={evs} tasks={tasks} nameOf={nameOf} />}
        {view === 'board' && (
          <div
            onTouchStart={(e) => { const t = e.touches[0]; swipe.current = [t.clientX, t.clientY]; }}
            onTouchEnd={(e) => {
              const s0 = swipe.current; swipe.current = null;
              if (!s0 || window.innerWidth >= 768 || (e.target as HTMLElement).closest('input,select,textarea,[role=listbox]')) return;
              const t = e.changedTouches[0]; const dx = t.clientX - s0[0]; const dy = t.clientY - s0[1];
              if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
              const i = tabs.findIndex((x) => x.k === col) + (dx < 0 ? 1 : -1);
              if (tabs[i]) goCol(tabs[i].k);
            }}
            className="space-y-4"
          >
            {/* Tab kolom (khusus mobile) */}
            <div role="tablist" className="relative grid gap-1 rounded-xl bg-ink/5 p-1 md:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
              {/* Pil yang bergeser mengikuti tab aktif */}
              <span
                aria-hidden
                className="absolute inset-y-1 left-1 rounded-lg bg-moss shadow-sm transition-transform duration-300 ease-out"
                style={{
                  width: `calc((100% - 0.5rem - ${(tabs.length - 1) * 0.25}rem) / ${tabs.length})`,
                  transform: `translateX(calc(${Math.max(0, tabs.findIndex((x) => x.k === col))} * (100% + 0.25rem)))`,
                }}
              />
              {tabs.map((x) => (
                <button
                  key={x.k}
                  role="tab"
                  aria-selected={col === x.k}
                  onClick={() => goCol(x.k)}
                  className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-sm transition-colors active:scale-95 ${col === x.k ? 'text-white' : 'text-ink/70'}`}
                >
                  <span className="truncate">{x.l}</span>
                  <span key={x.n} className={`a-pop rounded-full px-1.5 text-xs ${col === x.k ? 'bg-white/20' : 'bg-ink/10'}`}>{x.n}</span>
                </button>
              ))}
            </div>

            <div
              style={{ ['--cols' as string]: cols } as React.CSSProperties}
              className="grid items-start gap-4 transition-[grid-template-columns] duration-300 ease-out md:grid-cols-3 lg:gap-5 lg:[grid-template-columns:var(--cols)]"
            >
              {COLS.map(([k, label], i) => {
                const list = vis.filter((t) => t.status === k).sort(sorter);
                const isOver = over === k && drag !== null;
                const fold = folded.includes(k as string);
                return (
                  <section
                    key={k}
                    onDragOver={(e) => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== k) setOver(k); }}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === k ? null : o)); }}
                    onDrop={(e) => { e.preventDefault(); drop(k); }}
                    className={`min-w-0 space-y-2.5 rounded-2xl border p-3 transition-all duration-200 md:block lg:min-h-[28rem] ${
                      isOver ? 'scale-[1.01] border-moss/50 bg-moss/10 ring-4 ring-moss/10' : 'border-ink/5 bg-ink/[0.04]'
                    } ${col === k ? slide : 'hidden'}`}
                  >
                    {/* Strip kolom terlipat (desktop) */}
                    {fold && (
                      <button
                        onClick={() => toggleFold(k as string)}
                        aria-label={`Buka kolom ${label}`}
                        className="hidden w-full flex-col items-center gap-3 rounded-xl py-2 text-ink/70 transition hover:bg-ink/5 hover:text-ink lg:flex"
                      >
                        <FiChevronRight size={16} />
                        <span key={list.length} className="a-pop rounded-full bg-ink/10 px-2 py-0.5 text-xs">{list.length}</span>
                        <span className="text-sm font-medium [writing-mode:vertical-rl]">{label}</span>
                        <span className={`h-2 w-2 rounded-full ${DOTS[i] ?? 'bg-ink/30'} ${isOver ? 'animate-ping' : ''}`} />
                      </button>
                    )}

                    <h2 className={`hidden items-center gap-2 px-1 pb-1 text-sm font-medium md:flex ${fold ? 'lg:hidden' : ''}`}>
                      <span className={`h-2 w-2 rounded-full ${DOTS[i] ?? 'bg-ink/30'} ${isOver ? 'animate-ping' : ''}`} />
                      {label}
                      <span key={list.length} className="a-pop ml-auto rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">{list.length}</span>
                      <button
                        onClick={() => toggleFold(k as string)}
                        aria-label={`Lipat kolom ${label}`}
                        title="Lipat kolom"
                        className="hidden h-6 w-6 place-items-center rounded-md text-ink/40 transition hover:bg-ink/10 hover:text-ink active:scale-90 lg:grid"
                      >
                        <FiChevronLeft size={15} />
                      </button>
                    </h2>

                    <div className={`space-y-2.5 ${fold ? 'lg:hidden' : ''}`}>
                      {list.map((t, n) => {
                        const out = leaving.includes(t.id);
                        return (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={(e) => { setDrag(t.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); }}
                            onDragEnd={() => { setDrag(null); setOver(null); }}
                            style={out ? undefined : { animationDelay: `${Math.min(n, 8) * 40}ms` }}
                            className={`transition duration-200 md:cursor-grab md:active:cursor-grabbing ${out ? 'a-leave' : 'a-rise'} ${drag === t.id ? 'scale-95 opacity-40' : ''}`}
                          >
                            <TaskCard
                              t={t} team={team} ms={ms} today={today} me={me} nameOf={nameOf}
                              evs={evs.filter((e) => e.taskId === t.id && e.type !== 'time')}
                              tpls={tpls} patch={patch} del={del} timer={timer} allLabels={allLabels} onFocus={setFocusId}
                              comment={(id, text) => send('POST', { taskId: id, text })}
                              saveTpl={(name, items) => send('POST', { kind: 'template', text: name, data: JSON.stringify(items) })}
                              delEv={(id) => send('DELETE', { id })}
                            />
                          </div>
                        );
                      })}
                      {list.length === 0 && (
                        <p className={`rounded-xl border border-dashed px-3 py-8 text-center text-sm transition-colors ${isOver ? 'border-moss/50 text-moss' : 'border-ink/10 text-ink/40'}`}>
                          {isOver ? 'Lepas di sini' : filtering ? 'Tidak ada yang cocok' : 'Belum ada tugas'}
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
              {team && (
                <div className={`min-w-0 md:block ${col === 'members' ? slide : 'hidden'}`}>
                  <Members wid={ws.id} me={me} isAdmin={isAdmin} ms={ms} onGone={gone} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>

    {focusId && tasks.find((x) => x.id === focusId) && (
      <FocusMode task={tasks.find((x) => x.id === focusId)!} onClose={() => setFocusId(null)} timer={timer} onDone={(id) => patch(id, { status: 'done' })} />
    )}
    {aiOpen && <AiPlanner wid={ws.id} me={me} today={today} onClose={() => setAiOpen(false)} onAdded={load} />}

    {ren && (
      <div
        className="a-fade fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 backdrop-blur-sm sm:place-items-center"
        onMouseDown={(e) => { if (e.target === e.currentTarget) setRen(false); }}
      >
        <form
          onSubmit={rename}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ren-title"
          className="a-sheet w-full max-w-sm space-y-4 rounded-3xl border border-ink/10 bg-card p-6 shadow-2xl"
        >
          <div className="space-y-1">
            <h2 id="ren-title" className="font-display text-xl font-semibold tracking-tight">Pengaturan grup</h2>
            <p className="text-sm text-ink/60">Perubahan akan terlihat oleh semua anggota.</p>
          </div>
          <input
            autoFocus
            onFocus={(e) => e.target.select()}
            className={`${field} w-full text-base`}
            placeholder="Nama tim"
            aria-label="Nama tim"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className={`${field} w-full resize-none text-sm`}
            rows={2}
            maxLength={140}
            placeholder="Deskripsi singkat (opsional)"
            aria-label="Deskripsi grup"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <div role="radiogroup" aria-label="Visibilitas grup" className="relative grid grid-cols-2 gap-1 rounded-2xl bg-ink/5 p-1">
            <span aria-hidden className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-card shadow-md ring-1 ring-ink/10 transition-transform duration-300 ease-[cubic-bezier(.34,1.4,.64,1)] ${gVis === 'public' ? 'translate-x-full' : ''}`} />
            {([['private', 'Privat', FiLock], ['public', 'Publik', FiGlobe]] as const).map(([v, l, I]) => (
              <button key={v} type="button" role="radio" aria-checked={gVis === v} onClick={() => setGVis(v)} className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium transition-colors ${gVis === v ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
                <I size={14} />{l}
              </button>
            ))}
          </div>
          <p key={gVis} className="a-fade text-xs text-ink/55">
            {gVis === 'public' ? 'Tampil di halaman Jelajahi. Siapa pun bisa bergabung dengan satu klik.' : 'Tidak tampil di Jelajahi. Orang hanya bisa bergabung dengan ID tim dari kamu.'}
          </p>
          <button type="button" onClick={regenCode} disabled={regen} className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink/15 px-3 py-2 text-xs text-ink/70 transition hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:scale-95 disabled:opacity-60">
            <FiRefreshCw size={13} className={regen ? 'animate-spin' : ''} />Buat ID tim baru
          </button>
          {renErr && <p role="alert" className="a-rise rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">{renErr}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRen(false)} className="rounded-xl px-4 py-2.5 text-sm text-ink/70 transition hover:bg-ink/5 hover:text-ink active:scale-95">Batal</button>
            <button
              disabled={saving || !name.trim()}
              className="flex items-center gap-2 rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    )}
    </>
  );
}