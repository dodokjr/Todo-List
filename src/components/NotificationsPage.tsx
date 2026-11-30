'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FiBell, FiCheck, FiClock, FiMessageCircle, FiTrash2, FiUserPlus, FiUsers, FiX, FiInbox, FiPackage, FiCheckSquare } from 'react-icons/fi';
import { clearNotifs, markAllRead, markGroupRead, markRead, removeNotif, useNotifs, type Notif, type NotifKind } from '@/lib/notifs';
import type { UpdateRow } from '@/lib/releases';
import ReleaseCard from './ReleaseCard';
import { ago } from '@/lib/ago';
import { useTick } from './Presence';

const META: Record<NotifKind, { Icon: typeof FiBell; tone: string; label: string }> = {
  chat: { Icon: FiMessageCircle, tone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', label: 'Chat' },
  group: { Icon: FiUsers, tone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', label: 'Grup' },
  friend: { Icon: FiUserPlus, tone: 'bg-sky-500/15 text-sky-600 dark:text-sky-400', label: 'Teman' },
  task: { Icon: FiCheckSquare, tone: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400', label: 'Tugas & grup' },
  deadline: { Icon: FiClock, tone: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', label: 'Tenggat' },
  release: { Icon: FiPackage, tone: 'bg-violet-500/15 text-violet-600 dark:text-violet-400', label: 'Update aplikasi' },
  update: { Icon: FiBell, tone: 'bg-violet-500/15 text-violet-600 dark:text-violet-400', label: 'Update' },
};
type Tab = 'all' | 'chat' | 'friend' | 'team' | 'deadline' | 'update';
const TABS: { id: Tab; label: string; match: (k: NotifKind) => boolean }[] = [
  { id: 'all', label: 'Semua', match: () => true },
  { id: 'chat', label: 'Chat', match: (k) => k === 'chat' || k === 'group' },
  { id: 'friend', label: 'Teman', match: (k) => k === 'friend' },
  { id: 'team', label: 'Tim', match: (k) => k === 'task' },
  { id: 'deadline', label: 'Tenggat', match: (k) => k === 'deadline' },
  { id: 'update', label: 'Update', match: (k) => k === 'update' || k === 'release' },
];

export default function NotificationsPage({ uid }: { uid: string }) {
  const router = useRouter();
  const list = useNotifs(uid);
  const sp = useSearchParams(); const want = sp.get('tab');
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === want) ? (want as Tab) : 'all');
  useEffect(() => { if (want && TABS.some((t) => t.id === want)) setTab(want as Tab); }, [want, sp]);
  const [updates, setUpdates] = useState<UpdateRow[] | null>(null);
  const seenKey = `tf-upd-seen:${uid}`; const seenAt = useRef(0); // waktu terakhir kamu membuka tab Update (sebelum kunjungan ini)
  const [confirm, setConfirm] = useState(false);
  const [server, setServer] = useState<{ unread: number; requests: number } | null>(null);
  useTick();

  // Pesan yang masuk saat aplikasi tertutup tidak tercatat di riwayat, jadi tampilkan ringkasan dari server
  useEffect(() => {
    let off = false;
    fetch('/api/chat/summary', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off && d) setServer(d); }).catch(() => {});
    return () => { off = true; };
  }, []);
  useEffect(() => {
    try { seenAt.current = Number(localStorage.getItem(seenKey) || 0); } catch {}
    let off = false;
    fetch('/api/updates', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).then((l) => { if (!off) setUpdates(Array.isArray(l) ? l : []); }).catch(() => { if (!off) setUpdates([]); });
    return () => { off = true; };
  }, [seenKey]);
  // Membuka tab Update = semua pembaruan dianggap sudah dilihat
  useEffect(() => {
    if (tab !== 'update' || !updates) return;
    markGroupRead(uid, 'release');
    try { const newest = Math.max(0, ...updates.map((u) => Date.parse(u.createdAt) || 0)); if (newest) localStorage.setItem(seenKey, String(newest)); } catch {}
  }, [tab, updates, uid, seenKey]);
  useEffect(() => { if (!confirm) return; const t = setTimeout(() => setConfirm(false), 4000); return () => clearTimeout(t); }, [confirm]);

  const unread = list.filter((n) => !n.read).length;
  const shown = list.filter((n) => TABS.find((t) => t.id === tab)!.match(n.kind)).filter((n) => !(tab === 'update' && n.kind === 'release')); // di tab Update, rilis tampil sebagai kartu lengkap
  const count = (t: Tab) => list.filter((n) => !n.read && TABS.find((x) => x.id === t)!.match(n.kind)).length;
  const showCards = tab === 'update' && !!updates?.length;
  const open = (n: Notif) => { markRead(uid, n.id); if (n.href) router.push(n.href); };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <header className="flex items-center gap-2 sm:gap-3">
        <h1 className="flex min-w-0 items-center gap-2 font-display text-xl font-semibold sm:text-2xl"><FiBell className="shrink-0 text-moss" /><span className="truncate">Notifikasi</span>
          {unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-emerald-500 px-2 text-xs font-bold text-white">{unread}</span>}
        </h1>
        <div className="ml-auto flex shrink-0 gap-2">
          <button onClick={() => markAllRead(uid)} disabled={!unread} aria-label="Tandai semua dibaca" title="Tandai semua dibaca" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-ink/15 px-3 text-sm transition hover:border-moss/50 hover:text-moss active:scale-95 disabled:opacity-40"><FiCheck /><span className="hidden sm:inline">Tandai dibaca</span></button>
          <button
            onClick={() => { if (confirm) { clearNotifs(uid); setConfirm(false); } else setConfirm(true); }}
            disabled={!list.length}
            aria-label={confirm ? 'Yakin hapus semua notifikasi?' : 'Hapus semua notifikasi'} title="Hapus semua" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm transition active:scale-95 disabled:opacity-40 ${confirm ? 'border-rose-500 bg-rose-500 text-white' : 'border-ink/15 hover:border-rose-500/50 hover:text-rose-500'}`}
          ><FiTrash2 /><span className={confirm ? 'inline' : 'hidden sm:inline'}>{confirm ? 'Yakin?' : 'Hapus semua'}</span></button>
        </div>
      </header>

      {!!server && (server.unread > 0 || server.requests > 0) && (
        <Link href="/dashboard/chat" className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm transition hover:bg-emerald-500/15">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-white"><FiMessageCircle /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{server.unread > 0 ? `${server.unread} pesan pribadi belum dibaca` : 'Permintaan teman menunggu'}{server.unread > 0 && server.requests > 0 ? ` · ${server.requests} permintaan teman` : ''}</span>
            <span className="block text-xs text-ink/60">Buka Chat untuk membaca dan membalas</span>
          </span>
        </Link>
      )}

      <div role="tablist" aria-label="Filter notifikasi" className="-mx-1 flex gap-1 overflow-x-auto rounded-2xl bg-ink/5 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-medium transition ${tab === t.id ? 'bg-card shadow-sm' : 'text-ink/60 hover:text-ink'}`}>
            {t.label}{count(t.id) > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">{count(t.id)}</span>}
          </button>
        ))}
      </div>

      {showCards && (
        <section aria-label="Pembaruan aplikasi" className="space-y-3">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Apa yang baru di TodoFlow</h2>
          {updates!.map((u) => <ReleaseCard key={u.id} u={u} isNew={(Date.parse(u.createdAt) || 0) > seenAt.current && seenAt.current > 0} />)}
          {!!shown.length && <h2 className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Info dari developer</h2>}
        </section>
      )}
      {!shown.length && showCards ? null : !shown.length ? (
        <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-ink/15 px-6 py-16 text-center text-ink/55">
          <FiInbox size={30} />
          <p className="font-medium text-ink/70">Belum ada notifikasi</p>
          <p className="max-w-xs text-sm">Pesan chat, permintaan teman, tenggat tugas, dan update akan muncul di sini.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {shown.map((n) => {
            const m = META[n.kind];
            return (
              <li key={n.id} className={`a-rise group relative flex items-start gap-2 rounded-2xl border p-3 transition sm:gap-3 sm:p-3.5 ${n.read ? 'border-ink/10 bg-card' : 'border-emerald-500/40 bg-emerald-500/5 shadow-sm'}`}>
                <button onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 rounded-xl">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${m.tone}`}><m.Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{n.title}</span>
                      {!n.read && <span aria-label="Belum dibaca" className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
                    </span>
                    <span className="mt-0.5 block break-words text-sm text-ink/70 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] overflow-hidden">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-ink/45">{m.label} · {ago(new Date(n.at).toISOString())}</span>
                  </span>
                </button>
                <button onClick={() => removeNotif(uid, n.id)} aria-label="Hapus notifikasi" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/35 transition hover:bg-ink/10 hover:text-ink active:scale-90"><FiX size={14} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="px-1 text-center text-xs text-ink/45">Riwayat disimpan di perangkat ini (maksimal 100 terbaru).</p>
    </div>
  );
}
