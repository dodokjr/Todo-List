'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FiArrowLeft, FiZap, FiTarget, FiRepeat, FiCalendar, FiBell, FiUsers, FiGitBranch, FiDownload, FiCheckCircle, FiClock, FiPlus, FiTrash2, FiWifiOff, FiRefreshCw, FiExternalLink } from 'react-icons/fi';

type Task = { id: string; workspaceId: string; workspaceName: string; title: string; status: string; priority: string; due: string; assignee: string };
type Goal = { id: string; title: string; target: number; current: number };
type Habit = { id: string; title: string; days: string[] };
type Dependency = { taskId: string; prerequisiteId: string };
type AiTask = { title: string; priority: 'low' | 'med' | 'high'; dueOffsetDays: number; labels: string[]; checklist: string[] };
const STORE = 'todoflow-v2-studio';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const uid = () => Math.random().toString(36).slice(2, 10);

export default function ProductivityStudio({ name, tasks, plannerWorkspaceId }: { name: string; tasks: Task[]; plannerWorkspaceId: string }) {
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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) { const data = JSON.parse(raw); setGoals(data.goals || []); setHabits(data.habits || []); setDeps(data.deps || []); }
    } catch { /* abaikan data lokal yang rusak */ }
    const update = () => setOnline(navigator.onLine);
    update(); window.addEventListener('online', update); window.addEventListener('offline', update);
    if ('Notification' in window) setPermission(Notification.permission);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify({ goals, habits, deps })); } catch {} }, [goals, habits, deps]);

  const done = tasks.filter((t) => t.status === 'done').length;
  const open = tasks.length - done;
  const overdue = tasks.filter((t) => t.status !== 'done' && t.due && t.due < today()).length;
  const dueSoon = tasks.filter((t) => t.status !== 'done' && t.due && t.due >= today()).sort((a,b) => a.due.localeCompare(b.due)).slice(0, 5);
  const workload = useMemo(() => {
    const map = new Map<string, number>();
    tasks.filter(t => t.status !== 'done').forEach(t => { const key = t.assignee || 'Belum ditugaskan'; map.set(key, (map.get(key) || 0) + 1); });
    return [...map.entries()].sort((a,b) => b[1]-a[1]).slice(0, 5);
  }, [tasks]);
  const progress = tasks.length ? Math.round(done / tasks.length * 100) : 0;

  const addGoal = () => { if (!goalInput.trim()) return; setGoals(v => [...v, { id: uid(), title: goalInput.trim(), target: 10, current: 0 }]); setGoalInput(''); };
  const addHabit = () => { if (!habitInput.trim()) return; setHabits(v => [...v, { id: uid(), title: habitInput.trim(), days: [] }]); setHabitInput(''); };
  const toggleHabit = (id: string) => setHabits(v => v.map(h => h.id === id ? { ...h, days: h.days.includes(today()) ? h.days.filter(d => d !== today()) : [...h.days, today()] } : h));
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
      setAiResult(`${added} dari ${aiTasks.length} tugas berhasil ditambahkan. Muat ulang halaman untuk memperbarui statistik.`);
      setAiTasks([]);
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
  const panel = 'rounded-2xl border border-white/[0.08] bg-[#111827] p-5 shadow-[0_16px_50px_rgba(0,0,0,.18)]';
  const field = 'min-w-0 rounded-xl border border-white/10 bg-[#0b1220] px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-violet-400/60';
  const action = 'inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50';

  return <main className="min-h-[80vh] space-y-6 text-slate-100">
    <style jsx global>{`body{background:#080d18!important;color:#e5e7eb!important} .dark{--paper:8 13 24;--card:17 24 39;--ink:226 232 240;--moss:139 92 246;--accent:56 189 248;color-scheme:dark} .dark body{background:#080d18!important}`}</style>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><Link href="/dashboard" className="mb-3 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><FiArrowLeft/> Kembali ke TodoFlow</Link><p className="text-xs font-bold uppercase tracking-[.22em] text-violet-300">TODOfLOW / PRODUCTIVITY STUDIO</p><h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Ruang kendali produktivitas<span className="text-violet-400">.</span></h1><p className="mt-2 text-sm text-slate-400">Selamat datang, {name}. Pantau pekerjaan, target, dan fokus dalam satu tempat.</p></div>
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs"><span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`}/>{online ? 'Online' : 'Offline · data lokal tersedia'}</div>
    </div>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:'Total tugas',value:tasks.length,icon:<FiCheckCircle/>,hint:'Seluruh ruang kerja'},{label:'Belum selesai',value:open,icon:<FiClock/>,hint:'Perlu ditindaklanjuti'},{label:'Terlambat',value:overdue,icon:<FiBell/>,hint:'Lewat tenggat'},{label:'Produktivitas',value:`${progress}%`,icon:<FiTarget/>,hint:`${done} tugas selesai`}].map((x,i)=><div key={x.label} className={`${panel} relative overflow-hidden`}><div className="absolute -right-5 -top-6 h-24 w-24 rounded-full bg-violet-500/10 blur-2xl"/><div className="flex items-center justify-between text-sm text-slate-400"><span>{x.label}</span><span className="text-violet-300">{x.icon}</span></div><div className="mt-3 text-3xl font-bold tracking-tight">{x.value}</div><p className="mt-1 text-xs text-slate-500">{x.hint}</p></div>)}
    </section>

    <section className="grid gap-4 xl:grid-cols-[1.35fr_.85fr]">
      <div className={panel}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-violet-300">AI TASK PLANNER</p><h2 className="mt-1 text-xl font-semibold">Ubah tujuan menjadi rencana kerja</h2><p className="mt-1 text-sm text-slate-400">Tuliskan proyek atau target. AI akan memecahnya menjadi langkah yang terukur.</p></div><span className="rounded-xl bg-violet-500/15 p-3 text-xl text-violet-300"><FiZap/></span></div><div className="mt-4 flex flex-col gap-2 sm:flex-row"><input className={`${field} flex-1`} value={aiPrompt} onChange={e=>setAiPrompt(e.target.value)} placeholder="Contoh: Selesaikan proposal skripsi dalam 3 minggu"/><button className={action} onClick={runPlanner} disabled={aiBusy}>{aiBusy?<FiRefreshCw className="animate-spin"/>:<FiZap/>}{aiBusy?'Menyusun…':'Buat rencana'}</button></div>{aiResult&&<p className="mt-3 rounded-xl border border-violet-400/20 bg-violet-400/10 p-3 text-sm text-violet-100">{aiResult}</p>}{aiTasks.length>0&&<div className="mt-3 space-y-2">{aiTasks.map((task,i)=><div key={`${task.title}-${i}`} className="rounded-lg border border-white/[.07] bg-white/[.025] p-3"><p className="text-sm font-medium">{i+1}. {task.title}</p><p className="mt-1 text-xs text-slate-400">Prioritas {task.priority} · {task.dueOffsetDays} hari dari sekarang · {task.checklist?.length||0} langkah</p></div>)}<button className={action} onClick={addAiTasks} disabled={aiSaving}>{aiSaving?<FiRefreshCw className="animate-spin"/>:<FiPlus/>}Tambahkan semua tugas</button></div>}<p className="mt-3 text-xs text-slate-500">Menggunakan AI Gemini yang sudah tersedia. API key perlu diatur oleh pengelola.</p></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-sky-300">SMART SCHEDULING</p><h2 className="mt-1 text-xl font-semibold">Agenda terdekat</h2></div><FiCalendar className="text-xl text-sky-300"/></div><div className="mt-4 space-y-3">{dueSoon.length?dueSoon.map(t=><div key={t.id} className="flex items-center gap-3 border-b border-white/[.06] pb-3 last:border-0"><div className="min-w-12 rounded-lg bg-sky-400/10 px-2 py-2 text-center text-xs font-semibold text-sky-200">{t.due.slice(5).replace('-','/')}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{t.title}</p><p className="text-xs text-slate-500">{t.workspaceName} · {t.priority}</p></div></div>):<p className="text-sm text-slate-500">Belum ada tugas dengan tenggat mendatang.</p>}</div></div>
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">GOALS TRACKER</p><h2 className="mt-1 text-xl font-semibold">Target yang ingin dicapai</h2></div><FiTarget className="text-xl text-emerald-300"/></div><div className="mt-4 flex gap-2"><input className={`${field} flex-1`} value={goalInput} onChange={e=>setGoalInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addGoal()} placeholder="Tambah target baru…"/><button className={action} onClick={addGoal}><FiPlus/>Tambah</button></div><div className="mt-4 space-y-3">{goals.map(g=><div key={g.id} className="rounded-xl border border-white/[.07] bg-white/[.025] p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{g.title}</span><button aria-label="Hapus target" onClick={()=>setGoals(v=>v.filter(x=>x.id!==g.id))} className="text-slate-500 hover:text-rose-300"><FiTrash2/></button></div><div className="mt-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{width:`${Math.min(100,g.current/g.target*100)}%`}}/></div><span className="text-xs text-slate-400">{g.current}/{g.target}</span><button onClick={()=>setGoals(v=>v.map(x=>x.id===g.id?{...x,current:Math.min(x.target,x.current+1)}:x))} className="rounded-lg bg-emerald-400/10 px-2 py-1 text-xs text-emerald-200">+1</button></div></div>)}{!goals.length&&<p className="text-sm text-slate-500">Belum ada target. Tambahkan target pertamamu.</p>}</div></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-300">HABIT TRACKER</p><h2 className="mt-1 text-xl font-semibold">Kebiasaan hari ini</h2></div><FiRepeat className="text-xl text-amber-300"/></div><div className="mt-4 flex gap-2"><input className={`${field} flex-1`} value={habitInput} onChange={e=>setHabitInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addHabit()} placeholder="Contoh: Membaca 20 menit"/><button className={action} onClick={addHabit}><FiPlus/>Tambah</button></div><div className="mt-4 space-y-2">{habits.map(h=><div key={h.id} className="flex items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.025] p-3"><button onClick={()=>toggleHabit(h.id)} className={`grid h-6 w-6 place-items-center rounded-lg border ${h.days.includes(today())?'border-emerald-400 bg-emerald-400 text-slate-950':'border-white/20 text-transparent'}`}><FiCheckCircle/></button><span className="flex-1 text-sm">{h.title}</span><span className="text-xs text-slate-500">{h.days.length} hari</span><button aria-label="Hapus kebiasaan" onClick={()=>setHabits(v=>v.filter(x=>x.id!==h.id))} className="text-slate-500 hover:text-rose-300"><FiTrash2/></button></div>)}{!habits.length&&<p className="text-sm text-slate-500">Tambahkan kebiasaan untuk membangun konsistensi.</p>}</div></div>
    </section>

    <section className="grid gap-4 xl:grid-cols-2">
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">TASK DEPENDENCY</p><h2 className="mt-1 text-xl font-semibold">Urutan pekerjaan</h2><p className="mt-1 text-sm text-slate-400">Tentukan tugas yang harus selesai lebih dahulu.</p></div><FiGitBranch className="text-xl text-fuchsia-300"/></div><div className="mt-4 grid gap-2 sm:grid-cols-2"><select className={field} value={dependencyTask} onChange={e=>setDependencyTask(e.target.value)}><option value="">Pilih tugas lanjutan</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select><select className={field} value={prerequisite} onChange={e=>setPrerequisite(e.target.value)}><option value="">Harus menunggu tugas…</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></div><button className={`${action} mt-2`} onClick={addDependency}><FiPlus/>Tambahkan hubungan</button><div className="mt-4 space-y-2">{deps.map(d=><div key={`${d.taskId}-${d.prerequisiteId}`} className="flex items-center gap-2 rounded-lg bg-white/[.04] p-3 text-xs"><span className="flex-1 truncate">{tasks.find(t=>t.id===d.prerequisiteId)?.title || 'Tugas prasyarat'}</span><FiGitBranch className="shrink-0 text-fuchsia-300"/><span className="flex-1 truncate">{tasks.find(t=>t.id===d.taskId)?.title || 'Tugas lanjutan'}</span><button onClick={()=>setDeps(v=>v.filter(x=>x!==d))} className="text-slate-500 hover:text-rose-300"><FiTrash2/></button></div>)}{!deps.length&&<p className="text-sm text-slate-500">Belum ada hubungan antar-tugas.</p>}</div></div>
      <div className={panel}><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">TEAM WORKLOAD</p><h2 className="mt-1 text-xl font-semibold">Distribusi pekerjaan</h2><p className="mt-1 text-sm text-slate-400">Ringkasan tugas aktif berdasarkan penanggung jawab.</p></div><FiUsers className="text-xl text-cyan-300"/></div><div className="mt-5 space-y-4">{workload.map(([person,count])=><div key={person}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate">{person}</span><span className="text-slate-400">{count} tugas</span></div><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-400" style={{width:`${Math.max(5,count/Math.max(1,...workload.map(x=>x[1]))*100)}%`}}/></div></div>)}{!workload.length&&<p className="text-sm text-slate-500">Belum ada tugas aktif untuk dianalisis.</p>}</div><Link href="/dashboard/aplikasi" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200">Buka aplikasi dan ruang kerja <FiExternalLink/></Link></div>
    </section>

    <section className="grid gap-4 md:grid-cols-2">
      <div className={panel}><div className="flex items-center gap-3"><span className="rounded-xl bg-amber-400/10 p-3 text-amber-300"><FiBell/></span><div><h2 className="font-semibold">Notification Center</h2><p className="text-xs text-slate-400">Izin notifikasi browser pada perangkat ini.</p></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-slate-300">Status: <b className="capitalize">{permission}</b></span><button onClick={enableNotifications} className={action}>Aktifkan notifikasi</button></div>{notice&&<p className="mt-3 text-xs text-emerald-300">{notice}</p>}</div>
      <div className={panel}><div className="flex items-center gap-3"><span className="rounded-xl bg-sky-400/10 p-3 text-sky-300"><FiCalendar/></span><div><h2 className="font-semibold">Google Calendar</h2><p className="text-xs text-slate-400">Ekspor jadwal tugas ke kalender eksternal.</p></div></div><p className="mt-4 text-sm text-slate-400">Unduh file kalender .ics lalu impor ke Google Calendar. Sinkronisasi dua arah memerlukan OAuth dan kredensial Google Cloud.</p><button onClick={exportCalendar} className={`${action} mt-3`}><FiDownload/>Ekspor kalender (.ics)</button></div>
    </section>
    <p className="flex items-center gap-2 text-xs text-slate-500"><FiWifiOff/> Mode offline: target, kebiasaan, dan relasi tugas pada halaman ini disimpan di perangkat. Perubahan tugas server tetap membutuhkan koneksi internet.</p>
  </main>;
}
