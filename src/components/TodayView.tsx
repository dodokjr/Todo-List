'use client';
import Link from 'next/link';
import { useState } from 'react';
import { FiAlertCircle, FiArrowRight, FiCheck, FiCheckCircle, FiPlay, FiSun, FiSunrise, FiCalendar, FiZap, FiInbox } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { confetti } from '@/lib/confetti';
import { addDays, labelTone, parseLabels } from '@/lib/taskx';
import StreakCard from './StreakCard';

type Row = { id: string; title: string; status: string; priority: string; due: string; wid: string; ws: string; labels: string };
type Pick = { id: string; title: string; wid: string; ws: string; due: string; reason: string };
const pad = (n: number) => String(n).padStart(2, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const BAR: Record<string, string> = { low: 'bg-emerald-500', med: 'bg-amber-500', high: 'bg-rose-500' };
const greet = (h: number) => (h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam');

// Satu halaman untuk semua tugasmu dari semua folder: terlambat, hari ini, besok, minggu ini, nanti
export default function TodayView({ name, rows: init }: { name: string; rows: Row[] }) {
  const [rows, setRows] = useState(init); const [done, setDone] = useState(0);
  const [ai, setAi] = useState<{ busy: boolean; picks: Pick[]; tip: string; err: string } | null>(null);
  const today = localIso(new Date()); const tmr = addDays(today, 1); const wk = addDays(today, 7);

  const patch = async (r: Row, p: Partial<Row>) => {
    const prev = rows;
    if (p.status === 'done') { setRows((l) => l.filter((x) => x.id !== r.id)); setDone((n) => n + 1); confetti(50); } else setRows((l) => l.map((x) => (x.id === r.id ? { ...x, ...p } : x)));
    try { const x = await fetch('/api/tasks/' + r.id, { method: 'PATCH', body: JSON.stringify(p) }); if (!x.ok) throw new Error(); }
    catch { setRows(prev); if (p.status === 'done') setDone((n) => n - 1); toast.error('Perubahan gagal disimpan.'); }
  };
  const suggest = async () => {
    setAi({ busy: true, picks: [], tip: '', err: '' });
    try { const r = await fetch('/api/ai', { method: 'POST', body: JSON.stringify({ action: 'focus' }) }); const d = await r.json().catch(() => ({})); setAi(r.ok ? { busy: false, picks: d.picks || [], tip: d.tip || '', err: '' } : { busy: false, picks: [], tip: '', err: d.error || 'Gagal meminta saran.' }); }
    catch { setAi({ busy: false, picks: [], tip: '', err: 'Koneksi bermasalah.' }); }
  };

  const sort = (a: Row, b: Row) => (a.due || '9999').localeCompare(b.due || '9999') || ({ high: 0, med: 1, low: 2 } as Record<string, number>)[a.priority] - ({ high: 0, med: 1, low: 2 } as Record<string, number>)[b.priority];
  const groups: { k: string; label: string; Ic: typeof FiSun; tone: string; list: Row[] }[] = [
    { k: 'late', label: 'Terlambat', Ic: FiAlertCircle, tone: 'text-rose-500 bg-rose-500/10', list: rows.filter((r) => r.due && r.due < today) },
    { k: 'today', label: 'Hari ini', Ic: FiSun, tone: 'text-accent bg-accent/10', list: rows.filter((r) => r.due === today) },
    { k: 'tmr', label: 'Besok', Ic: FiSunrise, tone: 'text-moss bg-moss/10', list: rows.filter((r) => r.due === tmr) },
    { k: 'week', label: 'Minggu ini', Ic: FiCalendar, tone: 'text-sky-600 bg-sky-500/10 dark:text-sky-300', list: rows.filter((r) => r.due > tmr && r.due < wk) },
    { k: 'later', label: 'Nanti / tanpa tenggat', Ic: FiInbox, tone: 'text-ink/60 bg-ink/5', list: rows.filter((r) => !r.due || r.due >= wk) },
  ].map((g) => ({ ...g, list: g.list.sort(sort) })).filter((g) => g.list.length);
  const focusN = rows.filter((r) => r.due && r.due <= today).length;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-ink/55">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{greet(new Date().getHours())}, {name.split(/\s+/)[0]}</h1>
        <p className="text-ink/60">{focusN > 0 ? `${focusN} tugas perlu perhatian hari ini.` : rows.length ? 'Tidak ada yang mendesak hari ini. Nikmati harimu!' : 'Semua tugas beres. Mantap!'}{done > 0 && ` · ${done} selesai di sesi ini`}</p>
      </header>

      <StreakCard />

      <section className="rounded-2xl border border-ink/10 bg-card p-4 sm:p-5" aria-label="Saran AI">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-moss/10 text-moss"><FiZap /></span>
          <div className="min-w-0 flex-1"><h2 className="font-medium">Saran fokus dari AI</h2><p className="text-sm text-ink/55">Gemini memilih 3 tugas terbaik untuk dikerjakan hari ini.</p></div>
          <button onClick={suggest} disabled={ai?.busy || rows.length === 0} className="flex items-center gap-2 rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 active:scale-95 disabled:opacity-50">
            {ai?.busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Menganalisis…</> : ai ? 'Minta lagi' : 'Minta saran'}
          </button>
        </div>
        {ai?.err && <p role="alert" className="a-rise mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">{ai.err}</p>}
        {ai && !ai.busy && !ai.err && (
          <div className="a-rise mt-4 space-y-2">
            {ai.picks.map((p, i) => (
              <Link key={p.id} href={`/dashboard/${p.wid}?find=${encodeURIComponent(p.title)}`} className="group flex items-start gap-3 rounded-xl bg-ink/[0.04] p-3 transition hover:bg-moss/10">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-moss text-xs font-bold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{p.title}</span><span className="block text-xs text-ink/60">{p.reason} · {p.ws}</span></span>
                <FiArrowRight className="mt-1 shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-moss" />
              </Link>
            ))}
            {ai.picks.length === 0 && <p className="text-sm text-ink/55">AI tidak menemukan prioritas khusus.</p>}
            {ai.tip && <p className="px-1 pt-1 text-sm text-ink/70">💡 {ai.tip}</p>}
          </div>
        )}
      </section>

      {groups.length === 0 && (
        <div className="a-rise grid place-items-center gap-2 rounded-2xl border border-dashed border-ink/15 px-4 py-16 text-center"><FiCheckCircle size={30} className="text-moss" /><p className="font-medium">Tidak ada tugas aktif</p><p className="text-sm text-ink/55">Tambah tugas di salah satu folder untuk mulai.</p><Link href="/dashboard" className="mt-2 rounded-xl bg-moss px-4 py-2 text-sm font-medium text-white">Ke Beranda</Link></div>
      )}
      {groups.map(({ k, label, Ic, tone, list }) => (
        <section key={k} className="space-y-2" aria-label={label}>
          <h2 className="flex items-center gap-2 text-sm font-medium"><span className={`grid h-7 w-7 place-items-center rounded-lg ${tone}`}><Ic size={14} /></span>{label}<span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">{list.length}</span></h2>
          <ul className="space-y-2">
            {list.map((r) => (
              <li key={r.id} className="a-rise group flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-ink/10 transition hover:shadow-md">
                <button onClick={() => patch(r, { status: 'done' })} aria-label={`Selesaikan ${r.title}`} title="Tandai selesai" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-ink/25 text-transparent transition hover:border-moss hover:bg-moss hover:text-white active:scale-90"><FiCheck size={15} strokeWidth={3} /></button>
                <span className={`h-2 w-2 shrink-0 rounded-full ${BAR[r.priority]}`} aria-hidden />
                <Link href={`/dashboard/${r.wid}?find=${encodeURIComponent(r.title)}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium group-hover:text-moss">{r.title}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink/50">{r.ws}{r.due && <span>· {r.due.slice(8, 10)}/{r.due.slice(5, 7)}</span>}{parseLabels(r.labels).slice(0, 3).map((l) => <span key={l} className={`rounded-full px-1.5 py-px text-[10px] font-medium ${labelTone(l)}`}>{l}</span>)}</span>
                </Link>
                {r.status === 'todo' ? <button onClick={() => patch(r, { status: 'doing' })} className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-ink/60 ring-1 ring-ink/10 transition hover:bg-moss/10 hover:text-moss active:scale-95"><FiPlay size={11} />Mulai</button> : <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">Berjalan</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
