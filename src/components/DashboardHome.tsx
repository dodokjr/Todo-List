'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { useRouter } from 'next/navigation';
import { LiveClock, WeatherCard } from '@/components/WxWidgets';
import { everyVisible } from '@/lib/visible';
import StreakCard from '@/components/StreakCard';
import { TEMPLATES } from '@/lib/templates';
import {
  FiFolder, FiFolderPlus, FiUsers, FiUser, FiArrowUpRight, FiSearch, FiX, FiCommand, FiPlus, FiLogIn, FiAlertCircle, FiCopy, FiCheck, FiGlobe, FiLock, FiCompass, FiRefreshCw, FiClock, FiGrid, FiList,
  FiZap, FiTarget, FiRepeat, FiCalendar, FiBell, FiGitBranch, FiDownload, FiCheckCircle, FiTrash2, FiWifiOff, FiExternalLink,
} from 'react-icons/fi';

type Ws = { id: string; name: string; type: string; code?: string; members?: number; visibility?: string; description?: string };
type Out = { id: string; workspaceId: string; wsName: string; createdAt: string };
type Pub = { id: string; name: string; description: string; members: number };
type Filter = 'all' | 'personal' | 'team';
type Busy = null | 'create' | 'join' | string;

/* Motion dibuat hemat: satu urutan masuk di hero, sisanya hanya respons terhadap aksi */
const CSS = `
@keyframes dh-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.dh-rise{opacity:0;animation:dh-rise .6s cubic-bezier(.2,.8,.2,1) forwards}
.dh-view{opacity:0;animation:dh-rise .6s cubic-bezier(.2,.8,.2,1) forwards}
@supports (animation-timeline:view()){
  .dh-view{opacity:1;animation:dh-rise linear both;animation-timeline:view();animation-range:entry 0% entry 40%}
}
@keyframes dh-msg{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.dh-msg{animation:dh-msg .3s ease both}
@keyframes dh-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
.dh-shake{animation:dh-shake .4s ease both}
@keyframes dh-spin{to{transform:rotate(360deg)}}
.dh-spin{animation:dh-spin .8s linear infinite}
@keyframes dh-pop{0%{transform:scale(.4)}60%{transform:scale(1.2)}100%{transform:none}}
.dh-pop{animation:dh-pop .35s cubic-bezier(.34,1.56,.64,1) both}
@keyframes dh-skel{to{transform:translateX(100%)}}
.dh-skel{position:relative;overflow:hidden}
.dh-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgb(var(--ink,20 20 20)/.07),transparent);animation:dh-skel 1.4s infinite}
.dh-grid{background-image:linear-gradient(rgb(var(--ink,20 20 20)/.06) 1px,transparent 1px),linear-gradient(90deg,rgb(var(--ink,20 20 20)/.06) 1px,transparent 1px);background-size:32px 32px;mask-image:radial-gradient(ellipse at 100% 0%,#000 0%,transparent 65%);-webkit-mask-image:radial-gradient(ellipse at 100% 0%,#000 0%,transparent 65%)}
.dh-aurora{background:radial-gradient(60% 100% at 100% 0%,rgb(var(--moss,60 110 80)/.18),transparent 65%),radial-gradient(45% 80% at 0% 100%,rgb(var(--accent,245 158 11)/.12),transparent 65%)}
.dh-scroll{scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}
.dh-scroll::-webkit-scrollbar{display:none}
.dh-scroll>*{scroll-snap-align:start}
/* petunjuk geser di HP: ujung kanan memudar, hilang saat chip sudah membungkus */
.dh-fade{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 1.75rem),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 1.75rem),transparent)}
@media (min-width:640px){.dh-fade{-webkit-mask-image:none;mask-image:none}}
/* angkat kartu hanya di perangkat yang punya hover, supaya tidak "menempel" di layar sentuh */
.dh-lift{transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
@media (hover:hover){.dh-lift:hover{transform:translateY(-2px)}}
@media (prefers-reduced-motion:reduce){
  .dh-rise,.dh-view{opacity:1;animation:none}
  .dh-msg,.dh-shake,.dh-spin,.dh-pop,.dh-skel::after{animation:none!important}
  .dh-lift:hover{transform:none!important}
}
`;

const TONES = [
  { bar: 'bg-moss', soft: 'bg-moss/10', text: 'text-moss', ring: 'hover:border-moss/50' },
  { bar: 'bg-amber-500', soft: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400', ring: 'hover:border-amber-500/50' },
  { bar: 'bg-rose-500', soft: 'bg-rose-500/10', text: 'text-rose-600 dark:text-rose-400', ring: 'hover:border-rose-500/50' },
  { bar: 'bg-sky-500', soft: 'bg-sky-500/10', text: 'text-sky-600 dark:text-sky-400', ring: 'hover:border-sky-500/50' },
  { bar: 'bg-violet-500', soft: 'bg-violet-500/10', text: 'text-violet-600 dark:text-violet-400', ring: 'hover:border-violet-500/50' },
];

// Kolom kartu menyesuaikan lebar wadah sendiri (bukan lebar layar), jadi rapi dengan atau tanpa sidebar
const AUTO_GRID = 'grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))]';

const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const isTeam = (w: Ws) => w.type === 'team';
// Jumlah anggota: tampil "10+" bila lebih dari 10
const many = (n: number) => (n > 10 ? '10+' : String(n));
// Folder pribadi selalu hijau, folder tim dapat warna dari ID-nya
const toneOf = (w: Ws) => (isTeam(w) ? TONES[(hash(w.id) % 4) + 1] : TONES[0]);

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setN(to); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min((t - t0) / 800, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

// text-base di HP mencegah iOS memperbesar layar otomatis saat kolom difokus (terjadi bila font < 16px)
const field =
  'min-h-11 min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper/70 px-4 py-2.5 text-base outline-none transition placeholder:text-ink/40 hover:border-ink/30 focus:border-moss focus:bg-paper focus:ring-4 focus:ring-moss/15 sm:text-sm';

function FormCard({ icon, title, desc, tone, children }: { icon: ReactNode; title: string; desc: string; tone: (typeof TONES)[number]; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-ink/10 bg-card p-4 sm:p-6">
      <div className="flex items-start gap-3 sm:gap-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone.soft} ${tone.text}`}>{icon}</span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold sm:text-xl">{title}</h2>
          <p className="mt-0.5 text-sm text-ink/60 [text-wrap:pretty]">{desc}</p>
        </div>
      </div>
      <div className="mt-4 sm:mt-5">{children}</div>
    </section>
  );
}

function Submit({ busy, label, icon, tone }: { busy: boolean; label: string; icon: ReactNode; tone: 'moss' | 'sky' }) {
  const bg = tone === 'moss' ? 'bg-moss focus-visible:ring-moss/30' : 'bg-sky-500 focus-visible:ring-sky-500/30';
  return (
    <button
      type="submit"
      disabled={busy}
      aria-label={label}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-medium text-white transition hover:brightness-110 active:scale-[.97] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 sm:px-4 ${bg}`}
    >
      {busy ? <span className="dh-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" /> : icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function ErrorNote({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <p key={msg} role="alert" className="dh-shake mt-3 flex items-start gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">
      <FiAlertCircle className="mt-0.5 shrink-0" />
      {msg}
    </p>
  );
}

const chip = (on: boolean) =>
  `min-h-10 shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:min-h-9 ${on ? 'bg-moss text-white' : 'bg-ink/5 text-ink/70 hover:bg-ink/10'}`;

type StudioTask = { id: string; workspaceId: string; workspaceName: string; title: string; status: string; priority: string; due: string; assignee: string; assigneeName?: string };

/* ===== Productivity Studio (menyatu di Beranda) ===== */
type Goal = { id: string; title: string; target: number; current: number };
type Habit = { id: string; title: string; days: string[] };
type Dependency = { taskId: string; prerequisiteId: string };
type AiTask = { title: string; priority: 'low' | 'med' | 'high'; dueOffsetDays: number; labels: string[]; checklist: string[] };
const STUDIO_STORE = 'todoflow-v2-studio';
const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const rid = () => Math.random().toString(36).slice(2, 10);

function ProductivityStudio({ name, tasks, plannerWorkspaceId }: { name: string; tasks: StudioTask[]; plannerWorkspaceId: string }) {
  const router = useRouter();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [deps, setDeps] = useState<Dependency[]>([]);
  const [goalInput, setGoalInput] = useState('');
  const [habitInput, setHabitInput] = useState('');
  const [dependencyTask, setDependencyTask] = useState('');
  const [prerequisite, setPrerequisite] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState('');
  const [aiTasks, setAiTasks] = useState<AiTask[]>([]);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [online, setOnline] = useState(true);
  const [permission, setPermission] = useState('default');
  // Tanggal hari ini hanya diketahui di browser (zona waktu server bisa beda), jadi diisi setelah mount agar HTML server = klien
  const [todayStr, setTodayStr] = useState('');
  useEffect(() => { setTodayStr(isoToday()); }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STUDIO_STORE);
      if (raw) { const data = JSON.parse(raw); setGoals(data.goals || []); setHabits(data.habits || []); setDeps(data.deps || []); }
    } catch { /* abaikan data lokal yang rusak */ }
    const update = () => setOnline(navigator.onLine);
    update(); window.addEventListener('online', update); window.addEventListener('offline', update);
    if ('Notification' in window) setPermission(Notification.permission);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => { try { localStorage.setItem(STUDIO_STORE, JSON.stringify({ goals, habits, deps })); } catch {} }, [goals, habits, deps]);

  const done = tasks.filter((t) => t.status === 'done').length;
  const open = tasks.length - done;
  const overdue = tasks.filter((t) => t.status !== 'done' && t.due && todayStr && t.due < todayStr).length;
  const dueSoon = tasks.filter((t) => t.status !== 'done' && t.due && t.due >= todayStr).sort((a,b) => a.due.localeCompare(b.due)).slice(0, 5);
  const workload = useMemo(() => {
    const map = new Map<string, number>();
    tasks.filter(t => t.status !== 'done').forEach(t => { const key = t.assignee ? (t.assigneeName || 'Anggota tidak dikenal') : 'Belum ditugaskan'; map.set(key, (map.get(key) || 0) + 1); });
    return [...map.entries()].sort((a,b) => b[1]-a[1]).slice(0, 5);
  }, [tasks]);
  const progress = tasks.length ? Math.round(done / tasks.length * 100) : 0;

  const addGoal = () => { if (!goalInput.trim()) return; setGoals(v => [...v, { id: rid(), title: goalInput.trim(), target: 10, current: 0 }]); setGoalInput(''); };
  const addHabit = () => { if (!habitInput.trim()) return; setHabits(v => [...v, { id: rid(), title: habitInput.trim(), days: [] }]); setHabitInput(''); };
  const toggleHabit = (id: string) => setHabits(v => v.map(h => h.id === id ? { ...h, days: h.days.includes(isoToday()) ? h.days.filter(d => d !== isoToday()) : [...h.days, isoToday()] } : h));
  const addDependency = () => {
    if (!dependencyTask || !prerequisite || dependencyTask === prerequisite || deps.some(d => d.taskId === dependencyTask && d.prerequisiteId === prerequisite)) return;
    setDeps(v => [...v, { taskId: dependencyTask, prerequisiteId: prerequisite }]); setDependencyTask(''); setPrerequisite('');
  };
  const runPlanner = async () => {
    if (!aiPrompt.trim() || !plannerWorkspaceId) { setAiResult('Buat ruang kerja terlebih dahulu untuk menggunakan AI Planner.'); return; }
    setAiBusy(true); setAiResult('');
    try {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'plan', wid: plannerWorkspaceId, prompt: aiPrompt }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'AI Planner gagal dijalankan.');
      setAiTasks(Array.isArray(d.tasks) ? d.tasks : []);
      setAiResult(`AI menyusun ${d.tasks?.length || 0} tugas. Periksa hasilnya, lalu tambahkan ke ruang kerja.`);
    } catch (e) { setAiResult(e instanceof Error ? e.message : 'Terjadi kesalahan.'); }
    finally { setAiBusy(false); }
  };
  const addAiTasks = async () => {
    if (!plannerWorkspaceId || !aiTasks.length) return;
    setAiSaving(true);
    let added = 0;
    try {
      for (const task of aiTasks) {
        const due = new Date(); due.setDate(due.getDate() + Math.max(0, task.dueOffsetDays || 0));
        const dueLocal = `${due.getFullYear()}-${String(due.getMonth()+1).padStart(2,'0')}-${String(due.getDate()).padStart(2,'0')}`;
        const r = await fetch(`/api/workspaces/${plannerWorkspaceId}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: task.title, priority: task.priority, due: dueLocal, labels: task.labels, checklist: task.checklist }) });
        if (r.ok) added++;
      }
      setAiResult(`${added} dari ${aiTasks.length} tugas berhasil ditambahkan. Statistik diperbarui.`);
      setAiTasks([]);
      router.refresh();
    } catch { setAiResult('Sebagian tugas mungkin belum tersimpan. Periksa ruang kerja sebelum mencoba lagi.'); }
    finally { setAiSaving(false); }
  };
  const enableNotifications = async () => {
    if (!('Notification' in window)) { setNotice('Browser ini belum mendukung notifikasi.'); return; }
    const p = await Notification.requestPermission(); setPermission(p);
    if (p === 'granted') { new Notification('TodoFlow aktif', { body: 'Pengingat produktivitas diizinkan pada perangkat ini.' }); setNotice('Notifikasi browser berhasil diaktifkan.'); }
    else setNotice('Izin notifikasi belum diberikan.');
  };
  const exportCalendar = () => {
    const rows = tasks.filter(t => t.due).map(t => `BEGIN:VEVENT\nUID:${t.id}@todoflow\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}\nDTSTART;VALUE=DATE:${t.due.replaceAll('-','')}\nSUMMARY:${t.title.replace(/[\\,;]/g,' ')}\nDESCRIPTION:${t.workspaceName.replace(/[\\,;]/g,' ')} · ${t.priority}\nEND:VEVENT`);
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//TodoFlow//Productivity Studio//ID\nCALSCALE:GREGORIAN\n${rows.join('\n')}\nEND:VCALENDAR`;
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'todoflow-calendar.ics'; a.click(); URL.revokeObjectURL(url);
  };
  const panel = 'min-w-0 rounded-2xl border border-ink/10 bg-card p-4 sm:p-6';
  const field = 'min-h-11 min-w-0 rounded-xl border border-ink/15 bg-paper/70 px-4 py-2.5 text-base outline-none transition placeholder:text-ink/40 hover:border-ink/30 focus:border-moss focus:bg-paper focus:ring-4 focus:ring-moss/15 sm:text-sm';
  const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-moss px-3.5 text-sm font-medium text-white transition hover:brightness-110 active:scale-[.97] disabled:cursor-wait disabled:opacity-60';

  return <section id="studio" aria-label="Productivity Studio" className="dh-view scroll-mt-20 space-y-4 sm:space-y-6">
    {!online && <div role="status" className="flex w-fit items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"><FiWifiOff/> Offline · data lokal tersedia</div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:'Total tugas',value:tasks.length,icon:<FiCheckCircle/>,hint:'Seluruh ruang kerja'},{label:'Belum selesai',value:open,icon:<FiClock/>,hint:'Perlu ditindaklanjuti'},{label:'Terlambat',value:overdue,icon:<FiBell/>,hint:'Lewat tenggat'},{label:'Produktivitas',value:`${progress}%`,icon:<FiTarget/>,hint:`${done} tugas selesai`}].map((x,i)=><div key={x.label} className={`${panel} relative overflow-hidden`}><div className="absolute -right-5 -top-6 h-24 w-24 rounded-full bg-moss/10 blur-2xl"/><div className="flex items-center justify-between text-sm text-ink/60"><span>{x.label}</span><span className="text-moss">{x.icon}</span></div><div className="mt-3 font-display text-3xl font-semibold tabular-nums tracking-tight">{x.value}</div><p className="mt-1 text-xs text-ink/55">{x.hint}</p></div>)}
    </section>

    <section className="grid gap-4 xl:grid-cols-[1.35fr_.85fr]">
      <div className={panel}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-moss">AI TASK PLANNER</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Ubah tujuan menjadi rencana kerja</h2><p className="mt-1 text-sm text-ink/60">Tuliskan proyek atau target. AI akan memecahnya menjadi langkah yang terukur.</p></div><span className="rounded-xl bg-moss/10 p-3 text-xl text-moss"><FiZap/></span></div><div className="mt-4 flex flex-col gap-2 sm:flex-row"><input className={`${field} flex-1`} value={aiPrompt} onChange={e=>setAiPrompt(e.target.value)} placeholder="Contoh: Selesaikan proposal skripsi dalam 3 minggu"/><button className={action} onClick={runPlanner} disabled={aiBusy}>{aiBusy?<FiRefreshCw className="animate-spin"/>:<FiZap/>}{aiBusy?'Menyusun…':'Buat rencana'}</button></div>{aiResult&&<p className="mt-3 rounded-xl border border-moss/20 bg-moss/10 p-3 text-sm text-moss">{aiResult}</p>}{aiTasks.length>0&&<div className="mt-3 space-y-2">{aiTasks.map((task,i)=><div key={`${task.title}-${i}`} className="rounded-lg border border-ink/10 bg-ink/[.04] p-3"><p className="text-sm font-medium">{i+1}. {task.title}</p><p className="mt-1 text-xs text-ink/60">Prioritas {task.priority} · {task.dueOffsetDays} hari dari sekarang · {task.checklist?.length||0} langkah</p></div>)}<button className={action} onClick={addAiTasks} disabled={aiSaving}>{aiSaving?<FiRefreshCw className="animate-spin"/>:<FiPlus/>}Tambahkan semua tugas</button></div>}<p className="mt-3 text-xs text-ink/55">Menggunakan AI Gemini yang sudah tersedia. API key perlu diatur oleh pengelola.</p></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">SMART SCHEDULING</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Agenda terdekat</h2></div><FiCalendar className="text-xl text-sky-600 dark:text-sky-400"/></div><div className="mt-4 space-y-3">{dueSoon.length?dueSoon.map(t=><Link key={t.id} href={`/dashboard/${t.workspaceId}`} aria-label={`Buka folder ${t.workspaceName}: ${t.title}`} className="group -mx-2 flex items-center gap-3 rounded-xl border-b border-ink/10 px-2 pb-3 pt-2 transition last:border-0 hover:bg-ink/[.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"><div className="min-w-12 rounded-lg bg-sky-400/10 px-2 py-2 text-center text-xs font-semibold text-sky-700 dark:text-sky-300">{t.due.slice(5).replace('-','/')}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{t.title}</p><p className="text-xs text-ink/55">{t.workspaceName} · {t.priority}</p></div><FiExternalLink className="shrink-0 text-ink/40 transition group-hover:text-sky-300" aria-hidden/></Link>):<p className="text-sm text-ink/55">Belum ada tugas dengan tenggat mendatang.</p>}</div></div>
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">GOALS TRACKER</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Target yang ingin dicapai</h2></div><FiTarget className="text-xl text-emerald-600 dark:text-emerald-400"/></div><div className="mt-4 flex gap-2"><input className={`${field} flex-1`} value={goalInput} onChange={e=>setGoalInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addGoal()} placeholder="Tambah target baru…"/><button className={action} onClick={addGoal}><FiPlus/>Tambah</button></div><div className="mt-4 space-y-3">{goals.map(g=><div key={g.id} className="rounded-xl border border-ink/10 bg-ink/[.04] p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{g.title}</span><button aria-label="Hapus target" onClick={()=>setGoals(v=>v.filter(x=>x.id!==g.id))} className="text-ink/55 hover:text-rose-500"><FiTrash2/></button></div><div className="mt-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-emerald-400" style={{width:`${Math.min(100,g.current/g.target*100)}%`}}/></div><span className="text-xs text-ink/60">{g.current}/{g.target}</span><button onClick={()=>setGoals(v=>v.map(x=>x.id===g.id?{...x,current:Math.min(x.target,x.current+1)}:x))} className="rounded-lg bg-emerald-400/10 px-2 py-1 text-xs text-emerald-700 dark:text-emerald-300">+1</button></div></div>)}{!goals.length&&<p className="text-sm text-ink/55">Belum ada target. Tambahkan target pertamamu.</p>}</div></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">HABIT TRACKER</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Kebiasaan hari ini</h2></div><FiRepeat className="text-xl text-amber-600 dark:text-amber-400"/></div><div className="mt-4 flex gap-2"><input className={`${field} flex-1`} value={habitInput} onChange={e=>setHabitInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addHabit()} placeholder="Contoh: Membaca 20 menit"/><button className={action} onClick={addHabit}><FiPlus/>Tambah</button></div><div className="mt-4 space-y-2">{habits.map(h=><div key={h.id} className="flex items-center gap-3 rounded-xl border border-ink/10 bg-ink/[.04] p-3"><button onClick={()=>toggleHabit(h.id)} className={`grid h-6 w-6 place-items-center rounded-lg border ${h.days.includes(todayStr)?'border-emerald-400 bg-emerald-400 text-white':'border-ink/25 text-transparent'}`}><FiCheckCircle/></button><span className="flex-1 text-sm">{h.title}</span><span className="text-xs text-ink/55">{h.days.length} hari</span><button aria-label="Hapus kebiasaan" onClick={()=>setHabits(v=>v.filter(x=>x.id!==h.id))} className="text-ink/55 hover:text-rose-500"><FiTrash2/></button></div>)}{!habits.length&&<p className="text-sm text-ink/55">Tambahkan kebiasaan untuk membangun konsistensi.</p>}</div></div>
    </section>

    <section className="grid gap-4 xl:grid-cols-2">
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">TASK DEPENDENCY</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Urutan pekerjaan</h2><p className="mt-1 text-sm text-ink/60">Tentukan tugas yang harus selesai lebih dahulu.</p></div><FiGitBranch className="text-xl text-fuchsia-600 dark:text-fuchsia-400"/></div><div className="mt-4 grid gap-2 sm:grid-cols-2"><select className={field} value={dependencyTask} onChange={e=>setDependencyTask(e.target.value)}><option value="">Pilih tugas lanjutan</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select><select className={field} value={prerequisite} onChange={e=>setPrerequisite(e.target.value)}><option value="">Harus menunggu tugas…</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></div><button className={`${action} mt-2`} onClick={addDependency}><FiPlus/>Tambahkan hubungan</button><div className="mt-4 space-y-2">{deps.map(d=><div key={`${d.taskId}-${d.prerequisiteId}`} className="flex items-center gap-2 rounded-lg bg-ink/[.04] p-3 text-xs"><span className="flex-1 truncate">{tasks.find(t=>t.id===d.prerequisiteId)?.title || 'Tugas prasyarat'}</span><FiGitBranch className="shrink-0 text-fuchsia-600 dark:text-fuchsia-400"/><span className="flex-1 truncate">{tasks.find(t=>t.id===d.taskId)?.title || 'Tugas lanjutan'}</span><button onClick={()=>setDeps(v=>v.filter(x=>x!==d))} className="text-ink/55 hover:text-rose-500"><FiTrash2/></button></div>)}{!deps.length&&<p className="text-sm text-ink/55">Belum ada hubungan antar-tugas.</p>}</div></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">TEAM WORKLOAD</p><h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">Distribusi pekerjaan</h2><p className="mt-1 text-sm text-ink/60">Ringkasan tugas aktif berdasarkan penanggung jawab.</p></div><FiUsers className="text-xl text-cyan-600 dark:text-cyan-400"/></div><div className="mt-5 space-y-4">{workload.map(([person,count])=><div key={person}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate">{person}</span><span className="text-ink/60">{count} tugas</span></div><div className="h-2 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-cyan-400" style={{width:`${Math.max(5,count/Math.max(1,...workload.map(x=>x[1]))*100)}%`}}/></div></div>)}{!workload.length&&<p className="text-sm text-ink/55">Belum ada tugas aktif untuk dianalisis.</p>}</div><Link href="/dashboard/aplikasi" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300">Buka aplikasi dan ruang kerja <FiExternalLink/></Link></div>
    </section>

    <section className="grid gap-4 md:grid-cols-2">
      <div className={panel}><div className="flex items-center gap-3"><span className="rounded-xl bg-amber-400/10 p-3 text-amber-600 dark:text-amber-400"><FiBell/></span><div><h2 className="font-semibold">Notification Center</h2><p className="text-xs text-ink/60">Izin notifikasi browser pada perangkat ini.</p></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-ink/70">Status: <b className="capitalize">{permission}</b></span><button onClick={enableNotifications} className={action}>Aktifkan notifikasi</button></div>{notice&&<p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}</div>
      <div className={panel}><div className="flex items-center gap-3"><span className="rounded-xl bg-sky-400/10 p-3 text-sky-600 dark:text-sky-400"><FiCalendar/></span><div><h2 className="font-semibold">Google Calendar</h2><p className="text-xs text-ink/60">Ekspor jadwal tugas ke kalender eksternal.</p></div></div><p className="mt-4 text-sm text-ink/60">Unduh file kalender .ics lalu impor ke Google Calendar. Sinkronisasi dua arah memerlukan OAuth dan kredensial Google Cloud.</p><button onClick={exportCalendar} className={`${action} mt-3`}><FiDownload/>Ekspor kalender (.ics)</button></div>
    </section>
    <p className="flex items-center gap-2 text-xs text-ink/55"><FiWifiOff/> Mode offline: target, kebiasaan, dan relasi tugas pada halaman ini disimpan di perangkat. Perubahan tugas server tetap membutuhkan koneksi internet.</p>
  </section>;
}

export default function DashboardHome({ name, folders, requests = [], studioTasks = [], plannerWorkspaceId = '' }: { name: string; folders: Ws[]; requests?: Out[]; studioTasks?: StudioTask[]; plannerWorkspaceId?: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  useEffect(() => { try { const v = localStorage.getItem('dh-view'); if (v === 'list' || v === 'grid') setView(v); } catch {} }, []);
  const pickView = (v: 'grid' | 'list') => { setView(v); try { localStorage.setItem('dh-view', v); } catch {} };
  const [greet, setGreet] = useState('Halo');
  const [today, setToday] = useState('');

  const [teamName, setTeamName] = useState('');
  const [code, setCode] = useState('');
  const [errCreate, setErrCreate] = useState('');
  const [errJoin, setErrJoin] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const createRef = useRef<HTMLInputElement>(null);
  const formsRef = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState<'public' | 'private'>('private');
  const [desc, setDesc] = useState('');
  const [tpl, setTpl] = useState(''); // template folder ('' = kosong)

  // Tombol aksi cepat (HP): sembunyi saat form buat/gabung sudah terlihat atau saat mengetik
  const [formSeen, setFormSeen] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const el = formsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setFormSeen(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const isField = (n: EventTarget | null) => {
      const el = n as HTMLInputElement | null;
      return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(el.type)));
    };
    const inn = (e: FocusEvent) => { if (isField(e.target)) { clearTimeout(t); setTyping(true); } };
    const out = () => { clearTimeout(t); t = setTimeout(() => setTyping(false), 120); };
    document.addEventListener('focusin', inn);
    document.addEventListener('focusout', out);
    return () => { clearTimeout(t); document.removeEventListener('focusin', inn); document.removeEventListener('focusout', out); };
  }, []);
  const fab = !formSeen && !typing;

  // Jelajahi grup publik
  const [pub, setPub] = useState<Pub[] | null>(null);
  const [pubLoading, setPubLoading] = useState(false);
  const [pubQ, setPubQ] = useState('');
  const [pubErr, setPubErr] = useState('');
  const pubReq = useRef(0); // hanya respons terbaru yang dipakai (hindari hasil lama menimpa yang baru)
  const firstPub = useRef(true);
  const loadPub = async (q = pubQ) => {
    const id = ++pubReq.current;
    setPubLoading(true); setPubErr('');
    try {
      const res = await fetch('/api/workspaces/public?q=' + encodeURIComponent(q));
      if (id !== pubReq.current) return;
      if (res.ok) setPub(await res.json());
      else { setPub((p) => p ?? []); setPubErr('Gagal memuat grup publik.'); toast.error('Gagal memuat grup publik.'); }
    } catch {
      if (id !== pubReq.current) return;
      setPub((p) => p ?? []); setPubErr('Koneksi bermasalah.'); toast.error('Koneksi bermasalah saat memuat grup publik.');
    } finally {
      if (id === pubReq.current) setPubLoading(false);
    }
  };
  // Muat awal langsung, pencarian berikutnya ditunda 350 ms
  useEffect(() => {
    const t = setTimeout(() => loadPub(pubQ), firstPub.current ? 0 : 350);
    firstPub.current = false;
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pubQ]);

  // Permintaan gabung (grup privat) yang menunggu persetujuan admin
  const [cancelling, setCancelling] = useState<string | null>(null);
  async function cancelReq(r: Out) {
    setCancelling(r.id);
    try {
      const res = await fetch('/api/requests', { method: 'DELETE', body: JSON.stringify({ id: r.id }) });
      if (res.ok) { toast.success(`Permintaan ke “${r.wsName}” dibatalkan.`); router.refresh(); } else toast.error('Gagal membatalkan permintaan.');
    } catch { toast.error('Koneksi bermasalah.'); }
    setCancelling(null);
  }
  // Selama ada permintaan menunggu, cek berkala apakah admin sudah menyetujui
  const reqKey = requests.map((r) => r.id).join(',');
  useEffect(() => {
    if (!reqKey) return;
    return everyVisible(() => router.refresh(), 20000);
  }, [reqKey, router]);

  // Salin ID tim ke papan klip
  const [copied, setCopied] = useState<string | null>(null);
  async function copyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      const t = document.createElement('textarea');
      t.value = id;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(id);
    toast.success('ID tim disalin ke papan klip.');
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
  }

  useEffect(() => {
    const d = new Date();
    const h = d.getHours();
    setGreet(h < 4 ? 'Selamat malam' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam');
    setToday(d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }));
  }, []);

  const sorted = useMemo(
    () => [...folders].sort((a, b) => Number(isTeam(b)) - Number(isTeam(a)) || a.name.localeCompare(b.name, 'id')),
    [folders],
  );
  const teams = folders.filter(isTeam).length;
  const personal = folders.length - teams;

  const shown = sorted.filter((w) => {
    if (filter === 'personal' && isTeam(w)) return false;
    if (filter === 'team' && !isTeam(w)) return false;
    return w.name.toLowerCase().includes(query.trim().toLowerCase());
  });

  const first = name.trim().split(/\s+/)[0] || 'kamu';

  const chips: [Filter, string, number][] = [
    ['all', 'Semua', folders.length],
    ['personal', 'Pribadi', personal],
    ['team', 'Tim', teams],
  ];
  const chipIdx = chips.findIndex(([f]) => f === filter);

  const openPalette = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));

  const focusCreate = () => {
    createRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => createRef.current?.focus({ preventScroll: true }), reducedMotion() ? 0 : 350);
  };

  async function send(kind: string, body: object) {
    const setErr = kind === 'create' ? setErrCreate : kind === 'join' ? setErrJoin : setPubErr;
    setBusy(kind);
    setErr('');
    try {
      const res = await fetch('/api/workspaces', { method: 'POST', body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        const m = d.error || 'Terjadi kesalahan. Coba lagi.';
        setErr(m);
        toast.error(m);
        return;
      }
      if (res.status === 202 && d.pending) {
        setCode('');
        toast.info(d.already ? `Permintaan ke “${d.name}” masih menunggu persetujuan admin.` : `Permintaan bergabung ke “${d.name}” terkirim. Tunggu persetujuan admin.`);
        router.refresh();
        return;
      }
      if (kind === 'create') { setTeamName(''); setDesc(''); }
      else if (kind === 'join') setCode('');
      toast.success(kind === 'create' ? `Grup “${d.name}” dibuat sebagai grup ${d.visibility === 'public' ? 'publik' : 'privat'}.` : `Berhasil bergabung ke “${d.name}”.`);
      router.push('/dashboard/' + d.id);
      router.refresh();
    } catch {
      setErr('Koneksi bermasalah. Periksa internet lalu coba lagi.');
      toast.error('Koneksi bermasalah. Periksa internet lalu coba lagi.');
    } finally {
      setBusy(null);
    }
  }

  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) { toast.warning('Isi nama folder dulu.'); return setErrCreate('Isi nama folder dulu.'); }
    send('create', { name: teamName.trim(), visibility: vis, description: desc.trim(), template: tpl || undefined });
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { toast.warning('Isi ID tim dulu.'); return setErrJoin('Isi ID tim dulu.'); }
    send('join', { code: code.trim() });
  };

  const selTpl = TEMPLATES.find((t) => t.id === tpl);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-8">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Sapaan */}
      <header className="dh-rise relative isolate overflow-hidden rounded-3xl border border-ink/10 bg-card p-4 sm:p-6 lg:p-8">
        <div aria-hidden className="dh-aurora pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden className="dh-grid pointer-events-none absolute inset-0 -z-10" />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="min-w-0">
            <p className="inline-flex h-7 max-w-full items-center gap-2 truncate rounded-full border border-ink/10 bg-paper/80 px-3 text-xs capitalize text-ink/70">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-moss" aria-hidden />
              <span className="truncate">{today || '\u00A0'}</span>
            </p>
            <h1 key={greet} className="mt-3 break-words font-display text-[clamp(1.75rem,1.1rem+2.6vw,3rem)] font-semibold leading-[1.1] tracking-tight [text-wrap:balance]">
              {greet}, {first}.
            </h1>
            <p className="mt-2 max-w-md text-sm text-ink/65 [text-wrap:pretty] sm:text-base">
              {folders.length > 0 ? 'Pilih folder untuk mulai bekerja, atau buat dan gabung folder baru.' : 'Buat folder pertamamu, atau gabung lewat ID tim.'}
            </p>
          </div>

          <dl className="grid w-full grid-cols-3 gap-2 sm:gap-3 sm:max-w-md lg:w-auto lg:min-w-[22rem]">
            {(
              [
                ['Folder', folders.length, FiFolder],
                ['Tim', teams, FiUsers],
                ['Pribadi', personal, FiUser],
              ] as [string, number, typeof FiFolder][]
            ).map(([label, n, I]) => (
              <div key={label} className="min-w-0 rounded-2xl border border-ink/10 bg-paper/70 px-3 py-2.5 sm:px-4 sm:py-3">
                <dt className="flex items-center gap-1.5 truncate text-[11px] text-ink/60 sm:text-xs"><I size={12} className="shrink-0 text-moss" aria-hidden /><span className="truncate">{label}</span></dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums sm:text-3xl"><CountUp to={n} /></dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {/* Bento: jam, cuaca, streak, pintasan (1 kolom di HP, 2 di tablet kecil, 6 di tablet, 12 di desktop) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-6 xl:grid-cols-12 [&>div>section]:h-full">
        <div className="min-w-0 sm:col-span-2 md:col-span-2 xl:col-span-3"><LiveClock delay={120} /></div>
        <div className="min-w-0 sm:col-span-2 md:col-span-4 xl:col-span-5"><WeatherCard delay={200} /></div>
        <div className="min-w-0 sm:col-span-2 md:col-span-6 xl:col-span-4 [&>*]:h-full"><StreakCard compact /></div>
        {([
          ['/dashboard/hari-ini', '☀️', 'Hari Ini', 'Semua tugasmu dari semua folder, plus saran fokus AI.', 'from-amber-400/20'],
          ['/dashboard/chat/ai', '✨', 'Chat AI', 'Tanya Gemini soal tugas, minta rencana.', 'from-moss/20'],
        ] as const).map(([href, em, title, text, grad]) => (
          <Link key={href} href={href} className={`group relative isolate flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-ink/10 bg-gradient-to-br ${grad} via-card to-card p-3.5 transition hover:border-moss/40 hover:shadow-lg hover:shadow-black/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/25 sm:gap-4 sm:p-5 sm:col-span-1 md:col-span-3 xl:col-span-6`}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card/80 text-xl ring-1 ring-ink/10 sm:h-14 sm:w-14 sm:text-2xl" aria-hidden>{em}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base font-semibold sm:text-lg">{title}</span>
              <span className="block text-sm text-ink/60 [text-wrap:pretty]">{text}</span>
            </span>
            <FiArrowUpRight className="shrink-0 text-ink/30 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-moss" size={20} aria-hidden />
          </Link>
        ))}
      </div>

      {/* Buat & gabung folder: dua kolom otomatis begitu wadah cukup lebar */}
      <div ref={formsRef} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4 md:gap-5">
        <FormCard icon={<FiFolderPlus size={20} />} title="Buat folder baru" desc="Mulai ruang kerja tim, lalu bagikan ID-nya ke rekan." tone={TONES[0]}>
          <form onSubmit={create} noValidate>
            <div className="flex gap-2">
              <input
                ref={createRef}
                className={field}
                placeholder="Nama folder, mis. Tim Produk"
                aria-label="Nama folder baru"
                maxLength={60}
                enterKeyHint="done"
                value={teamName}
                onChange={(e) => { setTeamName(e.target.value); if (errCreate) setErrCreate(''); }}
              />
              <Submit busy={busy === 'create'} label="Buat folder" icon={<FiPlus size={18} />} tone="moss" />
            </div>
            <input className={`${field} mt-2 w-full`} placeholder="Deskripsi singkat (opsional)" aria-label="Deskripsi grup" maxLength={140} value={desc} onChange={(e) => setDesc(e.target.value)} />

            <fieldset className="mt-4 min-w-0">
              <legend className="mb-2 text-xs text-ink/55">Mulai dari template (opsional)</legend>
              <div className="dh-scroll dh-fade -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                <button type="button" aria-pressed={tpl === ''} onClick={() => setTpl('')} className={chip(tpl === '')}>Kosong</button>
                {TEMPLATES.map((t) => (
                  <button key={t.id} type="button" aria-pressed={tpl === t.id} title={t.desc} onClick={() => setTpl(t.id)} className={chip(tpl === t.id)}>
                    <span aria-hidden>{t.emoji}</span> {t.name}
                  </button>
                ))}
              </div>
              {selTpl && <p className="dh-msg mt-2 text-xs text-ink/55">{selTpl.desc}: berisi {selTpl.tasks.length} tugas contoh dengan tenggat dari hari ini.</p>}
            </fieldset>

            <div role="radiogroup" aria-label="Visibilitas grup" className="relative mt-4 grid grid-cols-2 gap-1 rounded-xl bg-ink/5 p-1">
              <span aria-hidden className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-card shadow-sm ring-1 ring-ink/10 transition-transform duration-300 ease-[cubic-bezier(.3,1.2,.5,1)] motion-reduce:transition-none ${vis === 'public' ? 'translate-x-full' : ''}`} />
              {([['private', 'Privat', FiLock], ['public', 'Publik', FiGlobe]] as const).map(([v, l, I]) => (
                <button key={v} type="button" role="radio" aria-checked={vis === v} onClick={() => setVis(v)} className={`relative z-10 flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:min-h-10 ${vis === v ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
                  <I size={14} className={vis === v ? 'dh-pop' : ''} key={String(vis === v)} />{l}
                </button>
              ))}
            </div>
            <p key={vis} className="dh-msg mt-2 text-xs text-ink/55 [text-wrap:pretty]">
              {vis === 'public' ? 'Publik: tampil di Jelajahi dan siapa pun bisa bergabung dengan satu klik.' : 'Privat: tersembunyi. Orang yang punya ID hanya bisa mengajukan permintaan, dan kamu (admin) yang menyetujui.'}
            </p>
            <ErrorNote msg={errCreate} />
          </form>
        </FormCard>

        <FormCard icon={<FiLogIn size={20} />} title="Gabung folder" desc="Punya ID tim dari rekan? Grup publik langsung masuk, grup privat menunggu persetujuan admin." tone={TONES[3]}>
          <form onSubmit={join} noValidate>
            <div className="flex gap-2">
              <input
                className={`${field} font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
                placeholder="ID tim"
                aria-label="ID tim untuk gabung"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                enterKeyHint="go"
                spellCheck={false}
                value={code}
                onChange={(e) => { setCode(e.target.value); if (errJoin) setErrJoin(''); }}
              />
              <Submit busy={busy === 'join'} label="Gabung" icon={<FiLogIn size={18} />} tone="sky" />
            </div>
            <ErrorNote msg={errJoin} />
          </form>
        </FormCard>
      </div>

      {/* Permintaan gabung yang menunggu persetujuan admin */}
      {requests.length > 0 && (
        <section aria-label="Permintaan bergabung" className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-3 sm:p-4">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
            <FiClock size={16} aria-hidden />Menunggu persetujuan admin
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs tabular-nums">{requests.length}</span>
          </h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="dh-msg flex items-center gap-3 rounded-xl bg-card px-3.5 py-2 text-sm ring-1 ring-ink/10">
                <FiLock className="shrink-0 text-amber-500" size={15} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{r.wsName}</span>
                <button type="button" disabled={cancelling === r.id} onClick={() => cancelReq(r)} className="min-h-10 shrink-0 rounded-lg px-3 text-xs text-ink/60 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-95 disabled:opacity-50 sm:min-h-9">Batalkan</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Alat: cari + filter. Menempel di atas hanya mulai layar sm; di HP ikut bergulir supaya tidak memakan layar */}
      {folders.length > 0 && (
        <div className="z-20 flex flex-col gap-2 rounded-2xl border border-ink/10 bg-paper/80 p-2 shadow-sm backdrop-blur-xl sm:sticky sm:top-3 sm:flex-row sm:items-center sm:gap-3">
          <label className="group relative min-w-0 flex-1">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 transition group-focus-within:text-moss" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari folder…"
              aria-label="Cari folder"
              type="search"
              enterKeyHint="search"
              className="min-h-11 w-full appearance-none rounded-xl border border-ink/15 bg-card py-2.5 pl-10 pr-10 text-base outline-none transition hover:border-ink/30 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian" className="dh-pop absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition hover:bg-moss/10 hover:text-moss">
                <FiX size={14} />
              </button>
            )}
          </label>

          <div role="tablist" aria-label="Filter folder" className="relative grid grid-cols-3 gap-1 rounded-xl bg-ink/5 p-1">
            <span aria-hidden className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-moss shadow-sm transition-transform duration-300 ease-[cubic-bezier(.3,1.2,.5,1)] motion-reduce:transition-none" style={{ transform: `translateX(${chipIdx * 100}%)` }} />
            {chips.map(([f, label, n]) => {
              const on = filter === f;
              return (
                <button
                  key={f}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(f)}
                  className={`relative z-10 flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:min-h-9 sm:px-3.5 ${on ? 'text-white' : 'text-ink/65 hover:text-ink'}`}
                >
                  {label}
                  <span className={`rounded-full px-1.5 font-mono text-[11px] tabular-nums ${on ? 'bg-white/25' : 'bg-ink/10'}`}>{n}</span>
                </button>
              );
            })}
          </div>

          <div role="group" aria-label="Tampilan folder" className="hidden shrink-0 gap-1 rounded-xl bg-ink/5 p-1 sm:flex">
            {([['grid', FiGrid, 'Grid'], ['list', FiList, 'Daftar']] as const).map(([v, I, l]) => (
              <button key={v} type="button" aria-pressed={view === v} aria-label={l} title={l} onClick={() => pickView(v)} className={`grid h-9 w-9 place-items-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 ${view === v ? 'bg-card text-moss shadow-sm ring-1 ring-ink/10' : 'text-ink/50 hover:text-ink'}`}><I size={16} /></button>
            ))}
          </div>

          <button onClick={openPalette} className="hidden min-h-11 items-center gap-2 rounded-xl border border-ink/15 px-3.5 text-sm text-ink/60 transition hover:border-moss/50 hover:bg-moss/10 hover:text-moss lg:flex" title="Buka palet perintah">
            <FiCommand size={14} aria-hidden />
            <kbd className="font-mono text-xs">Ctrl K</kbd>
          </button>
        </div>
      )}

      {/* Daftar folder */}
      {folders.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-ink/20 px-5 py-12 text-center sm:px-6 sm:py-16">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-moss/10 text-moss"><FiFolder size={30} /></span>
          <h2 className="mt-5 font-display text-xl font-semibold sm:text-2xl">Belum ada folder</h2>
          <p className="mt-2 max-w-sm text-sm text-ink/60 [text-wrap:pretty]">Buat folder baru atau gabung lewat ID tim di atas. Folder yang kamu ikuti akan muncul di sini.</p>
          <button type="button" onClick={focusCreate} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-moss px-4 text-sm font-medium text-white transition hover:brightness-110 active:scale-[.97]"><FiPlus size={16} />Buat folder pertama</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="dh-msg flex flex-col items-center px-4 py-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-moss/10 text-moss"><FiSearch size={24} /></span>
          <p className="mt-4 font-display text-lg font-semibold">Tidak ada folder yang cocok</p>
          <p className="mt-1 max-w-full break-words text-sm text-ink/60">{query ? `Tidak ada hasil untuk “${query}”.` : 'Belum ada folder di kategori ini.'}</p>
          <button onClick={() => { setQuery(''); setFilter('all'); }} className="mt-4 min-h-11 rounded-xl bg-moss/10 px-4 text-sm font-medium text-moss transition hover:bg-moss hover:text-white active:scale-95">Tampilkan semua</button>
        </div>
      ) : (
        <ul key={filter + view} className={`grid gap-3 sm:gap-4 ${view === 'grid' ? AUTO_GRID : 'grid-cols-1'}`}>
          {shown.map((w) => {
            const t = toneOf(w);
            const list = view === 'list';
            return (
              <li key={w.id} className="dh-msg min-w-0">
                <div className={`dh-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border ${list ? 'gap-3 md:flex-row md:items-center md:gap-5' : ''} border-ink/10 bg-card p-4 hover:shadow-lg hover:shadow-black/5 focus-within:ring-4 focus-within:ring-moss/25 sm:p-5 ${t.ring}`}>
                  <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${t.bar}`} />
                  <div className={`flex items-start gap-3 ${list ? 'md:w-72 md:shrink-0 md:items-center' : ''}`}>
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${t.soft} ${t.text}`}><FiFolder size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-lg font-semibold">
                        {/* tautan membentang menutupi seluruh kartu; tombol salin ID tetap bisa diklik di atasnya */}
                        <Link href={`/dashboard/${w.id}`} className="after:absolute after:inset-0 after:z-0 focus-visible:outline-none">{w.name}</Link>
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/55">
                        {isTeam(w) ? <FiUsers size={12} aria-hidden /> : <FiUser size={12} aria-hidden />}
                        {isTeam(w) ? (w.members != null ? `Tim, ${many(w.members)} anggota` : 'Tim') : 'Pribadi'}
                      </p>
                    </div>
                    <FiArrowUpRight className="shrink-0 text-ink/25 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-moss" size={18} aria-hidden />
                  </div>

                  {isTeam(w) && w.description && <p className={`line-clamp-2 text-sm text-ink/60 ${list ? 'md:max-w-md md:flex-1' : 'mt-3'}`}>{w.description}</p>}

                  {isTeam(w) && (
                    <div className={`flex flex-wrap items-center gap-2 ${list ? 'md:ml-auto md:shrink-0' : 'mt-auto pt-4'}`}>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${w.visibility === 'public' ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}>
                        {w.visibility === 'public' ? <FiGlobe size={12} aria-hidden /> : <FiLock size={12} aria-hidden />}
                        {w.visibility === 'public' ? 'Publik' : 'Privat'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyId(w.code || w.id)}
                        title="Salin ID tim"
                        aria-label={`Salin ID tim ${w.code || w.id}`}
                        className="relative z-10 inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-ink/15 px-3 font-mono text-xs text-ink/70 transition hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:min-h-8 sm:px-2.5"
                      >
                        <span className="truncate">{copied === (w.code || w.id) ? 'Tersalin' : `ID: ${w.code || w.id}`}</span>
                        {copied === (w.code || w.id) ? <FiCheck key="ok" className="dh-pop shrink-0 text-moss" size={12} strokeWidth={3} /> : <FiCopy className="shrink-0" size={12} />}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}

          {/* Kartu putus-putus: pintasan ke form buat folder */}
          {!query && filter !== 'personal' && (
            <li className="dh-msg min-w-0">
              <button
                type="button"
                onClick={focusCreate}
                className="group flex h-full min-h-[6.5rem] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-ink/20 py-4 text-ink/55 transition hover:border-moss/60 hover:bg-moss/[0.05] hover:text-moss active:scale-[.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/25 sm:min-h-[8.5rem]"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-moss/10 text-moss transition duration-300 group-hover:bg-moss group-hover:text-white"><FiPlus size={20} /></span>
                <span className="font-display text-base font-semibold">Folder baru</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {/* Productivity Studio (menyatu di beranda) */}
      <ProductivityStudio name={name} tasks={studioTasks} plannerWorkspaceId={plannerWorkspaceId} />

      {/* Jelajahi grup publik */}
      <section aria-labelledby="jelajah" className="dh-view space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400"><FiCompass size={20} /></span>
            <div className="min-w-0">
              <h2 id="jelajah" className="font-display text-xl font-semibold sm:text-2xl">Jelajahi grup publik</h2>
              <p className="text-sm text-ink/60 [text-wrap:pretty]">Temukan komunitas terbuka dan gabung tanpa perlu ID.</p>
            </div>
          </div>
          <div className="flex gap-2 sm:w-72 lg:w-80">
            <label className="group relative min-w-0 flex-1">
              <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 transition-colors group-focus-within:text-sky-500" />
              <input value={pubQ} onChange={(e) => setPubQ(e.target.value)} placeholder="Cari grup publik…" aria-label="Cari grup publik" enterKeyHint="search" className="min-h-11 w-full rounded-xl border border-ink/15 bg-card py-2.5 pl-10 pr-4 text-base outline-none transition hover:border-ink/30 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/15 sm:text-sm" />
            </label>
            <button type="button" onClick={() => loadPub()} aria-label="Muat ulang" title="Muat ulang" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-ink/15 text-ink/60 transition hover:bg-sky-500/10 hover:text-sky-500 active:scale-90">
              <FiRefreshCw size={16} className={pubLoading ? 'dh-spin' : ''} />
            </button>
          </div>
        </div>
        <ErrorNote msg={pubErr} />

        {pub === null ? (
          <ul className={`grid gap-3 sm:gap-4 ${AUTO_GRID}`} aria-busy="true">
            {[0, 1, 2].map((i) => <li key={i} className="dh-skel h-36 rounded-2xl border border-ink/10 bg-ink/5" />)}
          </ul>
        ) : pub.length === 0 ? (
          <div className="dh-msg flex flex-col items-center rounded-2xl border border-dashed border-ink/20 px-5 py-10 text-center sm:px-6">
            <FiGlobe size={26} className="text-sky-500" aria-hidden />
            <p className="mt-3 font-display text-lg font-semibold">{pubQ ? 'Tidak ada grup yang cocok' : 'Belum ada grup publik baru'}</p>
            <p className="mt-1 max-w-full break-words text-sm text-ink/60">{pubQ ? `Tidak ada hasil untuk “${pubQ}”.` : 'Buat grup publik pertama dengan memilih “Publik” di form atas.'}</p>
          </div>
        ) : (
          <ul aria-busy={pubLoading} className={`grid gap-3 transition-opacity sm:gap-4 ${AUTO_GRID} ${pubLoading ? 'opacity-60' : ''}`}>
            {pub.map((g) => {
              const t = TONES[(hash(g.id) % 4) + 1];
              const joining = busy === 'pub-' + g.id;
              return (
                <li key={g.id} className="dh-msg min-w-0">
                  <div className={`dh-lift flex h-full flex-col rounded-2xl border border-ink/10 bg-card p-4 hover:shadow-lg hover:shadow-black/5 sm:p-5 ${t.ring}`}>
                    <div className="flex items-start gap-3">
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${t.soft} ${t.text}`}><FiGlobe size={20} /></span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-lg font-semibold">{g.name}</h3>
                        <p className="flex items-center gap-1.5 text-xs text-ink/55"><FiUsers size={12} aria-hidden />{many(g.members)} anggota</p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 flex-1 text-sm text-ink/60">{g.description || 'Belum ada deskripsi.'}</p>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => send('pub-' + g.id, { joinId: g.id })}
                      className={`mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-white transition hover:brightness-110 active:scale-[.97] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 ${t.bar}`}
                    >
                      {joining ? <span className="dh-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" /> : <FiLogIn size={16} />}
                      {joining ? 'Bergabung…' : 'Gabung grup'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Tombol aksi cepat (HP): diletakkan di atas bottom bar, hilang saat form terlihat atau keyboard terbuka */}
      <button
        type="button"
        onClick={focusCreate}
        aria-label="Buat folder baru"
        aria-hidden={!fab || undefined}
        tabIndex={fab ? 0 : -1}
        className={`fixed right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-moss px-4 text-sm font-medium text-white shadow-lg shadow-moss/30 transition duration-300 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 motion-reduce:transition-none sm:hidden ${fab ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
        style={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom, 0px))', right: 'max(1rem, env(safe-area-inset-right, 0px))' }}
      >
        <FiPlus size={20} />Folder baru
      </button>
    </div>
  );
}