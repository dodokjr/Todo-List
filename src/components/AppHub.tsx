'use client';

import UserBadge from '@/components/UserBadge';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import { toggleTheme } from '@/lib/theme';
import type { PendingIn, PendingOut } from '@/lib/requests';
import {
  FiColumns, FiBarChart2, FiCalendar, FiPieChart, FiCompass, FiFolderPlus, FiSearch, FiSettings, FiMoon,
  FiSun, FiZap, FiCheck, FiX, FiInbox, FiClock, FiLock, FiUsers, FiUser, FiMessageSquare, FiBookOpen, FiTrendingUp, FiTarget, FiRepeat, FiGitMerge,
} from 'react-icons/fi';
import { Dot, Status, useTick } from './Presence';
import { everyVisible } from '@/lib/visible';

type Ws = { id: string; name: string; type: string };
type Friend = { userId: string; name: string; online: boolean; lastSeen: string; groups: string[] };

const FIELD = 'w-full rounded-xl border border-ink/15 bg-card px-3.5 py-2.5 text-sm outline-none transition hover:border-moss/50 focus:border-moss focus:ring-4 focus:ring-moss/20';
const TILE = 'a-rise group flex items-start gap-3 rounded-2xl border border-ink/10 bg-card p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-moss/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss active:scale-[0.98]';

function Tile({ icon, title, desc, href, onClick, i = 0, disabled }: { icon: ReactNode; title: string; desc: string; href?: string; onClick?: () => void; i?: number; disabled?: boolean }) {
  const inner = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-moss/10 text-moss transition group-hover:bg-moss group-hover:text-white">{icon}</span>
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-ink/55">{desc}</span>
      </span>
    </>
  );
  const style = { animationDelay: `${Math.min(i, 10) * 40}ms` };
  if (disabled) return <div className={`${TILE} pointer-events-none opacity-50`} style={style} aria-disabled>{inner}</div>;
  return href ? <Link href={href} className={TILE} style={style}>{inner}</Link> : <button type="button" onClick={onClick} className={TILE} style={style}>{inner}</button>;
}

export default function AppHub({ name, workspaces, incoming, outgoing }: { name: string; workspaces: Ws[]; incoming: PendingIn[]; outgoing: PendingOut[] }) {
  const router = useRouter();
  const [wid, setWid] = useState(workspaces[0]?.id ?? '');
  const [busy, setBusy] = useState('');
  const ws = workspaces.find((w) => w.id === wid);
  const isTeam = ws?.type === 'team';

  // Teman (anggota grup tim yang sama) beserta status online; diperbarui tiap 20 detik
  const [friends, setFriends] = useState<Friend[] | null>(null);
  useTick();
  useEffect(() => {
    let off = false;
    const load = () => fetch('/api/friends').then((x) => (x.ok ? x.json() : [])).then((d) => { if (!off) setFriends(d); }).catch(() => { if (!off) setFriends((f) => f ?? []); });
    load(); const stop = everyVisible(load, 20000);
    return () => { off = true; stop(); };
  }, []);
  const onlineN = friends?.filter((f) => f.online).length ?? 0;
  const go = (v: string) => `/dashboard/${wid}${v === 'board' ? '' : `?view=${v}`}`;

  // Segarkan berkala selama ada permintaan menunggu
  const key = incoming.length + ':' + outgoing.length;
  useEffect(() => {
    if (!incoming.length && !outgoing.length) return;
    return everyVisible(() => router.refresh(), 20000);
  }, [key, incoming.length, outgoing.length, router]);

  async function decide(r: PendingIn, action: 'approve' | 'reject') {
    setBusy(r.id);
    try {
      const x = await fetch(`/api/workspaces/${r.workspaceId}/requests`, { method: 'PATCH', body: JSON.stringify({ requestId: r.id, action }) });
      const d = await x.json().catch(() => ({}));
      if (x.ok) toast.success(action === 'approve' ? `${r.name} diterima ke “${r.wsName}”.` : `Permintaan ${r.name} ditolak.`);
      else toast.error(d.error || 'Gagal memproses permintaan.');
      router.refresh();
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy('');
  }
  async function cancel(r: PendingOut) {
    setBusy(r.id);
    try {
      const x = await fetch('/api/requests', { method: 'DELETE', body: JSON.stringify({ id: r.id }) });
      if (x.ok) toast.success(`Permintaan ke “${r.wsName}” dibatalkan.`); else toast.error('Gagal membatalkan permintaan.');
      router.refresh();
    } catch { toast.error('Koneksi bermasalah.'); }
    setBusy('');
  }

  const openPalette = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));

  return (
    <div className="space-y-8">
      <header className="a-rise space-y-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Aplikasi</h1>
        <p className="text-sm text-ink/60">Semua fitur TodoFlow di satu tempat, {name.trim().split(/\s+/)[0] || 'kamu'}.</p>
      </header>

      <section className="rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-500/10 via-card to-sky-500/5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-500"><FiTrendingUp size={21}/></span>
            <div><p className="text-xs font-bold uppercase tracking-[.18em] text-violet-500">TodoFlow 2.0</p><h2 className="mt-1 text-lg font-semibold">Productivity Studio</h2><p className="mt-1 max-w-xl text-sm text-ink/60">AI Task Planner, Smart Dashboard, Goals, Habit Tracker, beban kerja, dan kalender.</p></div>
          </div>
          <Link href="/dashboard/productivity" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-400">Buka Studio <FiTrendingUp/></Link>
        </div>
      </section>

      {/* Persetujuan anggota baru (admin grup privat) */}
      {incoming.length > 0 && (
        <section aria-label="Persetujuan anggota" className="a-rise space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <h2 className="flex items-center gap-2 text-sm font-medium text-amber-600 dark:text-amber-300"><FiInbox size={16} />Perlu persetujuanmu <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs">{incoming.length}</span></h2>
          <ul className="space-y-2">
            {incoming.map((r) => (
              <li key={r.id} className="a-rise flex items-center gap-3 rounded-xl bg-card p-3 text-sm ring-1 ring-ink/10">
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-500/15 font-semibold text-amber-600 dark:text-amber-300">{r.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.name} <span className="font-normal text-ink/50">ingin bergabung ke</span> {r.wsName}</p>
                  <p className="truncate text-xs text-ink/50">{r.email}</p>
                </div>
                <button disabled={busy === r.id} onClick={() => decide(r, 'approve')} className="flex h-9 items-center gap-1.5 rounded-xl bg-moss px-3 text-xs font-medium text-white transition hover:brightness-110 active:scale-95 disabled:opacity-50"><FiCheck size={15} />Terima</button>
                <button disabled={busy === r.id} onClick={() => decide(r, 'reject')} aria-label={`Tolak ${r.name}`} title="Tolak" className="grid h-9 w-9 place-items-center rounded-xl text-rose-500 transition hover:bg-rose-500/10 active:scale-90 disabled:opacity-50"><FiX size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {outgoing.length > 0 && (
        <section aria-label="Permintaan gabungmu" className="a-rise space-y-2 rounded-2xl border border-ink/10 bg-ink/[0.04] p-4">
          <h2 className="flex items-center gap-2 text-sm font-medium text-ink/70"><FiClock size={16} />Permintaan gabungmu</h2>
          <ul className="space-y-2">
            {outgoing.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-ink/10">
                <FiLock size={15} className="shrink-0 text-amber-500" />
                <span className="min-w-0 flex-1 truncate font-medium">{r.wsName}</span>
                <span className="text-xs text-ink/50">Menunggu admin</span>
                <button disabled={busy === r.id} onClick={() => cancel(r)} className="rounded-lg px-2.5 py-1.5 text-xs text-ink/60 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-95 disabled:opacity-50">Batalkan</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tampilan ruang kerja */}
      <section aria-labelledby="ap-ws" className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="ap-ws" className="font-display text-xl font-semibold">Ruang kerja</h2>
          {workspaces.length > 0 && (
            <label className="relative ml-auto w-full sm:w-64">
              <span className="sr-only">Pilih ruang kerja</span>
              <select value={wid} onChange={(e) => setWid(e.target.value)} className={FIELD}>
                {workspaces.map((w) => <option key={w.id} value={w.id}>{w.type === 'team' ? 'Tim · ' : 'Pribadi · '}{w.name}</option>)}
              </select>
            </label>
          )}
        </div>
        {workspaces.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ink/15 p-6 text-center text-sm text-ink/55">Belum ada ruang kerja. Buat atau gabung grup dulu.</p>
        ) : (
          <>
            <p className="flex items-center gap-1.5 text-xs text-ink/55">{ws?.type === 'team' ? <FiUsers size={13} /> : <FiUser size={13} />}Membuka tampilan untuk “{ws?.name}”</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Tile i={0} href={go('board')} icon={<FiColumns size={20} />} title="Papan tugas" desc="Kanban, drag & drop, checklist, timer" />
              <Tile i={1} href={go('timeline')} icon={<FiBarChart2 size={20} />} title="Timeline" desc="Jadwal tugas dari mulai sampai tenggat" />
              <Tile i={2} href={go('calendar')} icon={<FiCalendar size={20} />} title="Kalender" desc="Tenggat per tanggal dalam satu bulan" />
              <Tile i={3} href={go('report')} icon={<FiPieChart size={20} />} title="Laporan" desc="Ringkasan progres dan aktivitas tim" />
              <Tile i={5} href={go('goals')} icon={<FiTarget size={20} />} title="Goals Tracker" desc="Target yang ingin dicapai" />
              <Tile i={6} href={go('habits')} icon={<FiRepeat size={20} />} title="Habit Tracker" desc="Kebiasaan hari ini" />
              <Tile i={7} href={go('workload')} icon={<FiUsers size={20} />} title="Team Workload" desc="Distribusi pekerjaan" />
              <Tile i={8} href={go('deps')} icon={<FiGitMerge size={20} />} title="Task Dependency" desc="Urutan pekerjaan" />
              <Tile i={9} href={go('agenda')} icon={<FiZap size={20} />} title="Smart Scheduling" desc="Agenda terdekat" />
              <Tile i={10} href={go('chat')} disabled={!isTeam} icon={<FiMessageSquare size={20} />} title="Chat grup" desc={isTeam ? 'Ngobrol real-time dengan anggota tim' : 'Khusus grup tim'} />
            </div>
          </>
        )}
      </section>

      {/* Teman: status online dan terakhir online */}
      <section aria-labelledby="ap-friends" className="space-y-3">
        <div className="flex items-center gap-3">
          <h2 id="ap-friends" className="font-display text-xl font-semibold">Teman</h2>
          {friends && friends.length > 0 && <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">{onlineN} online</span>}
        </div>
        {friends === null ? (
          <p className="text-sm text-ink/45">Memuat teman…</p>
        ) : friends.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ink/15 p-6 text-center text-sm text-ink/55">Belum ada teman. Gabung atau buat grup tim untuk melihat siapa yang online.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {friends.map((f) => (
              <li key={f.userId} className="flex items-center gap-3 rounded-xl border border-ink/10 bg-card p-3 text-sm">
                <span className="relative shrink-0">
                  <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-moss/10 font-semibold text-moss">{f.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                  <Dot online={f.online} className="absolute -bottom-0.5 -right-0.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center font-medium"><span className="truncate">{f.name}</span><UserBadge uid={f.userId} /></p>
                  <p className="truncate text-xs"><Status online={f.online} lastSeen={f.lastSeen} /></p>
                  <p className="truncate text-[11px] text-ink/40">{f.groups.join(', ')}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Grup & akun */}
      <section aria-labelledby="ap-more" className="space-y-3">
        <h2 id="ap-more" className="font-display text-xl font-semibold">Grup & akun</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile i={2} href="/dashboard/chat/ai" icon={<FiZap size={20} />} title="Chat AI" desc="Tanya Gemini soal tugas, minta rencana" />
          <Tile i={3} href="/dashboard/hari-ini" icon={<FiSun size={20} />} title="Hari Ini" desc="Semua tugasmu, streak, dan saran AI" />
          <Tile i={4} href="/dashboard#jelajah" icon={<FiCompass size={20} />} title="Jelajahi grup publik" desc="Gabung komunitas terbuka tanpa ID" />
          <Tile i={5} href="/dashboard" icon={<FiFolderPlus size={20} />} title="Buat atau gabung grup" desc="Grup privat butuh persetujuan admin" />
          <Tile i={6} onClick={openPalette} icon={<FiSearch size={20} />} title="Pencarian cepat" desc="Ctrl/⌘ + K untuk cari dan perintah" />
          <Tile i={7} onClick={toggleTheme} icon={<FiMoon size={20} />} title="Ganti tema" desc="Beralih terang dan gelap" />
          <Tile i={8} href="/dashboard/pengaturan" icon={<FiSettings size={20} />} title="Pengaturan profil" desc="Nama dan warna avatar" />
          <Tile i={9} href="/docs" icon={<FiBookOpen size={20} />} title="Panduan penggunaan" desc="Tutorial langkah demi langkah" />
        </div>
      </section>
    </div>
  );
}
