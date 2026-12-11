'use client';
import DevBadge from './DevBadge';
import { MarkIcon } from './UserBadge';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { FiActivity, FiBell, FiCopy, FiFolder, FiLogOut, FiRefreshCw, FiSearch, FiSend, FiTrash2, FiUsers, FiAlertTriangle, FiX, FiPackage, FiPlus, FiMessageCircle, FiServer, FiCpu, FiShield, FiEdit3, FiTerminal, FiCheckSquare, FiEye, FiArrowUpRight } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { ago } from '@/lib/ago';
import { unusedReasons, type FolderRow } from '@/lib/folders';
import type { Alert } from '@/lib/types';
import type { UserRow } from '@/lib/devstats';
import { Dot } from './Presence';
import ReleaseCard from './ReleaseCard';
import DevInbox from './DevInbox';
import DevSystem from './DevSystem';
import DevAi from './DevAi';
import DevMonitor from './DevMonitor';
import ThemeToggle from './ThemeToggle';
import DevEditor from './DevEditor';
import DevTerminal from './DevTerminal';
import { Avatar, Card, Empty, IconChip, Loading, Pill, danger, field, fieldLabel, ghost, iconBtn, surface, type Tone } from './DevUi';
import { CHANGE_META, CHANGE_TYPES, bumpVersion, formatChanges, type Change, type UpdateRow } from '@/lib/releases';
import { everyVisible } from '@/lib/visible';

type Data = { users: UserRow[]; folders: FolderRow[]; alerts: Alert[]; totals: { users: number; online: number; folders: number; tasks: number; messages: number }; views?: { views: number; visitors: number; today: number } | null };
type Tab = 'ringkas' | 'inbox' | 'user' | 'folder' | 'alert' | 'update' | 'ai' | 'monitor' | 'sistem' | 'editor' | 'terminal';
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'ringkas', label: 'Ringkasan', icon: <FiActivity /> }, { id: 'inbox', label: 'Inbox', icon: <FiMessageCircle /> }, { id: 'user', label: 'Pengguna', icon: <FiUsers /> },
  { id: 'folder', label: 'Folder', icon: <FiFolder /> }, { id: 'alert', label: 'Alert', icon: <FiBell /> },
  { id: 'update', label: 'Update', icon: <FiPackage /> }, { id: 'ai', label: 'Token AI', icon: <FiCpu /> }, { id: 'monitor', label: 'Monitor', icon: <FiShield /> }, { id: 'sistem', label: 'Sistem', icon: <FiServer /> },
  { id: 'editor', label: 'Editor', icon: <FiEdit3 /> }, { id: 'terminal', label: 'Terminal', icon: <FiTerminal /> },
];
const KIND: Record<string, { emoji: string; label: string }> = { birthday: { emoji: '🎂', label: 'Ulang tahun' }, sleep: { emoji: '🌙', label: 'Pengingat tidur' }, info: { emoji: '📢', label: 'Info' } };
const th = 'p-3 font-medium';

export default function DevDashboard() {
  const r = useRouter();
  const [d, setD] = useState<Data | null>(null); const [tab, setTab] = useState<Tab>('ringkas'); const [spin, setSpin] = useState(false);
  const load = useCallback(async () => {
    setSpin(true);
    try {
      const res = await fetch('/api/dev/overview', { cache: 'no-store' });
      if (res.status === 403) { window.location.href = '/developer/login'; return; }
      setD(await res.json());
    } catch { toast.error('Gagal memuat data.'); }
    setSpin(false);
  }, []);
  useEffect(() => { load(); return everyVisible(load, 30000); }, [load]);
  const logout = async () => { await fetch('/api/dev/logout', { method: 'POST' }); r.push('/developer/login'); r.refresh(); };
  const unusedCount = d ? d.folders.filter((f) => unusedReasons(f, 60).length).length : 0;

  return (
    <div className="relative mx-auto max-w-6xl p-4 md:p-8">
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-gradient-to-b from-moss/10 via-moss/[0.03] to-transparent dark:from-moss/20" />
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-moss to-moss/70 text-lg text-white shadow-lg shadow-moss/25"><FiCheckSquare /></span>
        <div className="mr-auto min-w-0">
          <h1 className="font-display text-2xl font-semibold leading-tight">Dashboard Developer</h1>
          <p className="text-sm text-ink/55">Kelola pengguna, folder, alert, dan update TodoFlow</p>
        </div>
        <ThemeToggle />
        <button onClick={load} className={ghost}><FiRefreshCw className={spin ? 'animate-spin' : ''} />Muat ulang</button>
        <button onClick={logout} className={danger}><FiLogOut />Keluar</button>
      </header>

      <nav className="sticky top-2 z-30 mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-ink/[0.08] bg-card/80 p-1.5 shadow-sm backdrop-blur-xl dark:border-white/[0.07]" aria-label="Bagian dashboard">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} aria-current={on} className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${on ? 'bg-moss text-white shadow-md shadow-moss/30' : 'text-ink/60 hover:bg-ink/5 hover:text-ink'}`}>
              {t.icon}{t.label}
              {t.id === 'folder' && unusedCount > 0 && <span className={`rounded-full px-1.5 text-[11px] ${on ? 'bg-white/25' : 'bg-amber-500/20 text-amber-700 dark:text-amber-400'}`}>{unusedCount}</span>}
            </button>
          );
        })}
      </nav>

      {tab === 'editor' ? <div key="editor" className="a-rise"><DevEditor /></div> : tab === 'terminal' ? <div key="terminal" className="a-rise"><DevTerminal /></div> : tab === 'monitor' ? <div key="monitor" className="a-rise"><DevMonitor /></div> : tab === 'ai' ? <div key="ai" className="a-rise"><DevAi /></div> : tab === 'inbox' ? <div key="inbox" className="a-rise"><DevInbox /></div> : tab === 'sistem' ? <div key="sistem" className="a-rise"><DevSystem /></div> : !d ? <Loading /> : (
        <div key={tab} className="a-rise">
          {tab === 'ringkas' && <Summary d={d} go={setTab} />}
          {tab === 'user' && <Users d={d} reload={load} />}
          {tab === 'folder' && <Folders d={d} reload={load} />}
          {tab === 'alert' && <Alerts d={d} reload={load} />}
          {tab === 'update' && <Updates />}
        </div>
      )}
    </div>
  );
}

function Summary({ d, go }: { d: Data; go: (t: Tab) => void }) {
  const unused = d.folders.filter((f) => unusedReasons(f, 60).length).length;
  const onlinePct = d.totals.users ? Math.round((d.totals.online / d.totals.users) * 100) : 0;
  const cards: { t: string; n: number | string; s: string; icon: ReactNode; tone: Tone; to?: Tab }[] = [
    { t: 'Folder', n: d.totals.folders, s: `${unused} tidak terpakai`, icon: <FiFolder />, tone: unused ? 'warn' : 'ok', to: 'folder' },
    { t: 'Tugas', n: d.totals.tasks, s: 'di semua folder', icon: <FiCheckSquare />, tone: 'info' },
    { t: 'Pesan grup', n: d.totals.messages, s: 'di semua grup', icon: <FiMessageCircle />, tone: 'info' },
    { t: 'Alert aktif', n: d.alerts.length, s: 'terjadwal & terkirim', icon: <FiBell />, tone: 'warn', to: 'alert' },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button onClick={() => go('user')} className={`${surface} group relative overflow-hidden bg-gradient-to-br from-moss/15 via-card to-card p-5 text-left transition hover:border-moss/40 hover:shadow-md sm:col-span-2`}>
        <div className="flex items-start justify-between">
          <IconChip><FiUsers /></IconChip>
          <FiArrowUpRight className="text-ink/30 transition group-hover:text-moss" />
        </div>
        <p className="mt-4 text-[13px] text-ink/55">Pengguna</p>
        <p className="font-display text-5xl font-semibold leading-none tabular-nums">{d.totals.users}</p>
        <div className="mt-4 flex items-center gap-2 text-sm text-ink/65"><Dot online className="motion-safe:animate-pulse" />{d.totals.online} online sekarang</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-emerald-500 transition-all duration-700" style={{ width: `${onlinePct}%` }} /></div>
      </button>

      {d.views && (
        <div className={`${surface} p-5 sm:col-span-2`}>
          <div className="flex items-start justify-between"><IconChip tone="info"><FiEye /></IconChip><Pill tone="mute">{d.views.today} hari ini</Pill></div>
          <p className="mt-4 text-[13px] text-ink/55">Dilihat</p>
          <p className="font-display text-5xl font-semibold leading-none tabular-nums">{d.views.views.toLocaleString('id-ID')}</p>
          <p className="mt-4 text-sm text-ink/65">{d.views.visitors.toLocaleString('id-ID')} pengunjung unik</p>
        </div>
      )}

      {cards.map((c) => {
        const body = (
          <>
            <div className="flex items-center justify-between"><p className="text-[13px] text-ink/55">{c.t}</p><IconChip tone={c.tone}>{c.icon}</IconChip></div>
            <p className="mt-2 font-display text-3xl font-semibold leading-none tabular-nums">{c.n}</p>
            <p className="mt-2 text-xs text-ink/50">{c.s}</p>
          </>
        );
        return c.to
          ? <button key={c.t} onClick={() => go(c.to!)} className={`${surface} p-4 text-left transition hover:border-moss/40 hover:shadow-md`}>{body}</button>
          : <div key={c.t} className={`${surface} p-4`}>{body}</div>;
      })}
    </div>
  );
}

function Confirm({ title, body, word, onYes, onNo }: { title: string; body: ReactNode; word?: string; onYes: () => void; onNo: () => void }) {
  const [t, setT] = useState(''); const ok = !word || t.trim().toUpperCase() === word;
  return (
    <div className="a-fade fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal onClick={onNo}>
      <div className="a-sheet w-full max-w-md rounded-3xl border border-ink/10 bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-500/15 text-lg text-rose-500"><FiAlertTriangle /></span><h3 className="text-lg font-semibold">{title}</h3></div>
        <div className="text-sm leading-relaxed text-ink/70">{body}</div>
        {word && <input className="inp mt-4" placeholder={`Ketik ${word} untuk melanjutkan`} value={t} onChange={(e) => setT(e.target.value)} autoFocus />}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onNo} className={ghost}>Batal</button>
          <button onClick={onYes} disabled={!ok} className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-600 active:scale-[0.98] disabled:opacity-40">Hapus</button>
        </div>
      </div>
    </div>
  );
}

function copy(t: string) { navigator.clipboard?.writeText(t).then(() => toast.success('ID disalin.'), () => toast.error('Gagal menyalin.')); }

function Users({ d, reload }: { d: Data; reload: () => void }) {
  const [q, setQ] = useState(''); const [del, setDel] = useState<UserRow | null>(null); const [busy, setBusy] = useState(false);
  const rows = useMemo(() => { const k = q.trim().toLowerCase(); return k ? d.users.filter((u) => `${u.name} ${u.email} ${u.id}`.toLowerCase().includes(k)) : d.users; }, [d.users, q]);
  async function run() {
    if (!del) return; setBusy(true);
    const res = await fetch('/api/dev/users', { method: 'DELETE', body: JSON.stringify({ id: del.id }) }); const j = await res.json().catch(() => ({}));
    setBusy(false); if (!res.ok) return toast.error(j.error || 'Gagal menghapus pengguna.');
    toast.success(`${del.name} dihapus.`); setDel(null); reload();
  }
  return (
    <section>
      <div className="relative mb-4 max-w-sm"><FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" /><input className="inp pl-10" placeholder="Cari nama, email, atau ID…" aria-label="Cari pengguna" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className={`${surface} overflow-x-auto`}>
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-ink/[0.08] text-xs text-ink/50"><tr><th className={th}>Pengguna</th><th className={th}>ID</th><th className={th}>Status</th><th className={`${th} text-right`}>Folder</th><th className="p-3" /></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-ink/[0.05] transition last:border-0 hover:bg-ink/[0.02]">
                <td className="p-3"><div className="flex items-center gap-3"><div className="relative"><Avatar name={u.name} /><Dot online={u.online} className="absolute -bottom-0.5 -right-0.5" /></div><div className="min-w-0"><p className="flex items-center font-medium"><span className="truncate">{u.name}</span>{u.badge && <MarkIcon mark={u.badge} />}</p><p className="truncate text-xs text-ink/50">{u.email}</p></div></div></td>
                <td className="p-3"><button onClick={() => copy(u.id)} title="Salin ID" className="flex items-center gap-1.5 rounded-md bg-ink/[0.05] px-2 py-1 font-mono text-xs text-ink/60 transition hover:text-moss">{u.id.slice(0, 8)}…<FiCopy size={12} /></button></td>
                <td className="p-3"><span className="text-xs text-ink/60">{u.online ? <Pill tone="ok">Online</Pill> : u.lastSeen ? ago(u.lastSeen) : 'Belum pernah'}</span></td>
                <td className="p-3 text-right tabular-nums">{u.folders}</td>
                <td className="p-3"><div className="flex items-center justify-end gap-1"><DevBadge user={u} onSaved={reload} /><button onClick={() => setDel(u)} aria-label={`Hapus ${u.name}`} className={iconBtn}><FiTrash2 size={15} /></button></div></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5}><Empty icon={<FiUsers />}>Tidak ada pengguna.</Empty></td></tr>}
          </tbody>
        </table>
      </div>
      {del && <Confirm title={`Hapus ${del.name}?`} word="HAPUS" onNo={() => !busy && setDel(null)} onYes={run}
        body={<>Akun <b>{del.email}</b> akan dihapus permanen beserta folder pribadi, keanggotaan grup, teman, dan chat pribadinya. Grup tim yang ia ikuti tetap ada (admin dialihkan bila perlu). Tindakan ini tidak bisa dibatalkan.</>} />}
    </section>
  );
}

function Folders({ d, reload }: { d: Data; reload: () => void }) {
  const [days, setDays] = useState(60); const [only, setOnly] = useState(true); const [sel, setSel] = useState<Set<string>>(new Set()); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const rows = useMemo(() => d.folders.map((f) => ({ f, why: unusedReasons(f, days) })), [d.folders, days]);
  const shown = rows.filter((r) => !only || r.why.length);
  const unused = rows.filter((r) => r.why.length);
  const chosen = unused.filter((r) => sel.has(r.f.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  async function run() {
    setBusy(true);
    const res = await fetch('/api/dev/folders', { method: 'DELETE', body: JSON.stringify({ ids: chosen.map((r) => r.f.id), days }) }); const j = await res.json().catch(() => ({}));
    setBusy(false); setAsk(false); if (!res.ok) return toast.error(j.error || 'Gagal menghapus folder.');
    toast.success(`${j.deleted} folder dihapus${j.skipped ? `, ${j.skipped} dilewati` : ''}.`); setSel(new Set()); reload();
  }
  return (
    <section>
      <div className={`${surface} mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 p-4 text-sm`}>
        <label className="flex items-center gap-2">Tidak aktif lebih dari <input type="number" min={0} max={3650} className="inp !w-20 !py-1" value={days} onChange={(e) => setDays(Math.max(0, Number(e.target.value) || 0))} /> hari</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />Hanya yang tidak terpakai ({unused.length})</label>
        <button onClick={() => setSel(new Set(unused.map((r) => r.f.id)))} className={ghost}>Pilih semua yang tidak terpakai</button>
        <button onClick={() => setAsk(true)} disabled={!chosen.length} className="ml-auto flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 font-medium text-white transition hover:bg-rose-600 active:scale-[0.98] disabled:opacity-40"><FiTrash2 />Hapus terpilih ({chosen.length})</button>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-ink/50">Dianggap tidak terpakai: pemilik sudah dihapus, tanpa anggota, grup tim kosong (tanpa tugas &amp; pesan), atau tanpa aktivitas lebih dari batas hari. Folder pribadi milik pengguna aktif tidak pernah dihapus dari sini.</p>
      <div className={`${surface} overflow-x-auto`}>
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-ink/[0.08] text-xs text-ink/50"><tr><th className="w-10 p-3" /><th className={th}>Folder</th><th className={th}>Pemilik</th><th className={`${th} text-right`}>Anggota</th><th className={`${th} text-right`}>Tugas</th><th className={`${th} text-right`}>Pesan</th><th className={th}>Aktivitas</th><th className={th}>Status</th></tr></thead>
          <tbody>
            {shown.map(({ f, why }) => (
              <tr key={f.id} className={`border-b border-ink/[0.05] transition last:border-0 hover:bg-ink/[0.02] ${sel.has(f.id) ? 'bg-rose-500/[0.04]' : ''}`}>
                <td className="p-3"><input type="checkbox" aria-label={`Pilih ${f.name}`} disabled={!why.length} checked={sel.has(f.id)} onChange={() => toggle(f.id)} /></td>
                <td className="p-3"><p className="font-medium">{f.name}</p><p className="text-xs text-ink/50">{f.type === 'team' ? `Tim · ${f.visibility === 'public' ? 'publik' : 'privat'}` : 'Pribadi'} · {f.code}</p></td>
                <td className="p-3 text-ink/70">{f.ownerName}</td>
                <td className="p-3 text-right tabular-nums">{f.members}</td><td className="p-3 text-right tabular-nums">{f.tasks}</td><td className="p-3 text-right tabular-nums">{f.messages}</td>
                <td className="p-3 text-xs text-ink/60">{f.lastActivity ? ago(f.lastActivity) : '—'}</td>
                <td className="p-3">{why.length ? <div className="flex flex-wrap gap-1">{why.map((w) => <Pill key={w} tone="warn" className="!text-[11px]">{w}</Pill>)}</div> : <Pill tone="ok">Terpakai</Pill>}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={8}><Empty icon="🎉">Tidak ada folder yang tidak terpakai.</Empty></td></tr>}
          </tbody>
        </table>
      </div>
      {ask && <Confirm title={`Hapus ${chosen.length} folder?`} word="HAPUS" onNo={() => !busy && setAsk(false)} onYes={run}
        body={<><p>Semua tugas, pesan, dan anggota di dalamnya ikut terhapus permanen:</p><ul className="mt-2 max-h-32 list-inside list-disc overflow-y-auto">{chosen.map((r) => <li key={r.f.id}>{r.f.name}</li>)}</ul></>} />}
    </section>
  );
}

const TEMPLATES: Record<string, { title: string; message: string; daily: string }> = {
  birthday: { title: '🎂 Selamat Ulang Tahun!', message: 'Selamat ulang tahun, {nama}! Semoga panjang umur, sehat selalu, dan semua rencanamu berjalan lancar. 🎉', daily: '' },
  sleep: { title: '🌙 Waktunya Istirahat', message: 'Sudah malam, {nama}. Simpan dulu tugasmu dan tidur ya. Besok dilanjutkan dengan tenaga baru. 😴', daily: '22:00' },
  info: { title: '📢 Pengumuman', message: '', daily: '' },
};

function Alerts({ d, reload }: { d: Data; reload: () => void }) {
  const [kind, setKind] = useState('birthday'); const [title, setTitle] = useState(TEMPLATES.birthday.title); const [message, setMessage] = useState(TEMPLATES.birthday.message);
  const [target, setTarget] = useState('all'); const [repeat, setRepeat] = useState(false); const [time, setTime] = useState('22:00'); const [busy, setBusy] = useState(false);
  const pick = (k: string) => { const t = TEMPLATES[k]; setKind(k); setTitle(t.title); setMessage(t.message); setRepeat(!!t.daily); if (t.daily) setTime(t.daily); };
  const nameOf = (id: string) => d.users.find((u) => u.id === id)?.name || id;
  async function send() {
    setBusy(true);
    const res = await fetch('/api/dev/alerts', { method: 'POST', body: JSON.stringify({ kind, title, message, target, daily: repeat ? time : '' }) }); const j = await res.json().catch(() => ({}));
    setBusy(false); if (!res.ok) return toast.error(j.error || 'Gagal mengirim alert.');
    toast.success(repeat ? 'Alert harian dijadwalkan.' : `Alert terkirim ke ${j.delivered} pengguna online. Yang offline melihatnya saat membuka aplikasi (24 jam).`); reload();
  }
  async function remove(a: Alert) { const res = await fetch('/api/dev/alerts', { method: 'DELETE', body: JSON.stringify({ id: a.id }) }); if (res.ok) { toast.success('Alert dihapus.'); reload(); } else toast.error('Gagal menghapus alert.'); }
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <Card title="Kirim alert" className="space-y-4">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Jenis alert">
          {Object.entries(KIND).map(([k, v]) => <button key={k} role="radio" aria-checked={kind === k} onClick={() => pick(k)} className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${kind === k ? 'border-moss bg-moss/10 text-moss ring-1 ring-moss' : 'border-ink/10 hover:bg-ink/5'}`}>{v.emoji} {v.label}</button>)}
        </div>
        <label className={field}><span className={fieldLabel}>Judul</span><input className="inp" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className={field}><span className={fieldLabel}>Pesan <span className="font-normal text-ink/40">({'{nama}'} diganti nama penerima)</span></span><textarea className="inp min-h-28" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <label className={field}><span className={fieldLabel}>Penerima</span>
          <select className="inp" value={target} onChange={(e) => setTarget(e.target.value)}><option value="all">Semua pengguna</option>{d.users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}</select></label>
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-ink/[0.04] p-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />Ulangi setiap hari pukul</label>
          <input type="time" className="inp !w-32 !py-1" aria-label="Jam pengulangan" disabled={!repeat} value={time} onChange={(e) => setTime(e.target.value)} />
          <span className="text-xs text-ink/45">mengikuti jam perangkat penerima</span>
        </div>
        <button onClick={send} disabled={busy || !title.trim() || !message.trim()} className="btn flex items-center gap-2"><FiSend />{busy ? 'Mengirim…' : repeat ? 'Jadwalkan' : 'Kirim sekarang'}</button>
      </Card>

      <div className="space-y-4">
        <Card title="Pratinjau">
          <div className="rounded-2xl border border-moss/20 bg-gradient-to-br from-moss/15 to-moss/5 p-4"><p className="font-semibold">{title || 'Judul alert'}</p><p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink/75">{(message || 'Isi pesan…').replace(/\{nama\}/gi, 'Budi')}</p></div>
        </Card>
        <Card title={`Alert aktif (${d.alerts.length})`}>
          <ul className="space-y-2">
            {d.alerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-xl border border-ink/[0.08] p-3 text-sm">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink/[0.05] text-lg">{KIND[a.kind]?.emoji || '📢'}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.title}</p><p className="text-xs text-ink/50">{a.target === 'all' ? 'Semua pengguna' : nameOf(a.target)} · {a.daily ? `harian ${a.daily}` : `kedaluwarsa ${a.expiresAt && Date.parse(a.expiresAt) < Date.now() ? 'sudah' : ago(a.createdAt)}`}</p></div>
                <button onClick={() => remove(a)} aria-label="Hapus alert" className={iconBtn}><FiX /></button>
              </li>
            ))}
            {!d.alerts.length && <li><Empty icon={<FiBell />}>Belum ada alert.</Empty></li>}
          </ul>
        </Card>
      </div>
    </section>
  );
}

// Catatan pembaruan (changelog): dikirim ke semua pengguna dan tersimpan permanen di Notifikasi > Update
function Updates() {
  const [list, setList] = useState<UpdateRow[] | null>(null);
  const [version, setVersion] = useState(''); const [title, setTitle] = useState('');
  const [rows, setRows] = useState<Change[]>([{ type: 'baru', text: '' }]); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/dev/updates', { cache: 'no-store' });
      if (res.status === 403) { window.location.href = '/developer/login'; return; }
      const l: UpdateRow[] = await res.json(); setList(l); setVersion((v) => v || bumpVersion(l[0]?.version));
    } catch { toast.error('Gagal memuat riwayat update.'); setList([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const setRow = (i: number, p: Partial<Change>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const filled = rows.filter((r) => r.text.trim());
  async function send() {
    setBusy(true);
    const res = await fetch('/api/dev/updates', { method: 'POST', body: JSON.stringify({ version, title, items: filled }) }); const j = await res.json().catch(() => ({}));
    setBusy(false); if (!res.ok) return toast.error(j.error || 'Gagal mengirim update.');
    toast.success(`Update v${version} terkirim ke ${j.delivered} pengguna online. Yang offline menerima notifikasinya saat membuka aplikasi.`);
    setTitle(''); setRows([{ type: 'baru', text: '' }]); setVersion(bumpVersion(version)); load();
  }
  async function remove(u: UpdateRow) {
    if (!confirm(`Hapus catatan update v${u.version}? Catatan ini hilang dari halaman Notifikasi semua pengguna.`)) return;
    const res = await fetch('/api/dev/updates', { method: 'DELETE', body: JSON.stringify({ id: u.id }) });
    if (res.ok) { toast.success('Catatan update dihapus.'); load(); } else toast.error('Gagal menghapus catatan update.');
  }
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <Card title="Kirim update terbaru" hint="Tampil sebagai notifikasi ke semua pengguna dan tersimpan di Notifikasi > Update." className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <label className={field}><span className={fieldLabel}>Versi</span><input className="inp" maxLength={20} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0.0" /></label>
          <label className={field}><span className={fieldLabel}>Judul update</span><input className="inp" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="mis. Chat lebih lengkap" /></label>
        </div>
        <fieldset className="space-y-2">
          <legend className={fieldLabel}>Apa saja yang diperbarui <span className="font-normal text-ink/40">({filled.length}/20)</span></legend>
          {rows.map((r, i) => (
            <div key={i} className="flex flex-col gap-2 sm:flex-row">
              <select className="inp !w-full shrink-0 !py-2 sm:!w-36" aria-label={`Jenis perubahan ${i + 1}`} value={r.type} onChange={(e) => setRow(i, { type: e.target.value as Change['type'] })}>
                {CHANGE_TYPES.map((t) => <option key={t} value={t}>{CHANGE_META[t].label}</option>)}
              </select>
              <div className="flex min-w-0 flex-1 gap-2">
                <input className="inp min-w-0 flex-1 !py-2" maxLength={160} aria-label={`Isi perubahan ${i + 1}`} value={r.text} onChange={(e) => setRow(i, { text: e.target.value })} placeholder="Tulis perubahan…" />
                <button type="button" onClick={() => setRows((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [{ type: 'baru', text: '' }]))} aria-label={`Hapus baris ${i + 1}`} className={`${iconBtn} !h-10 !w-10`}><FiX /></button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setRows((l) => [...l, { type: l[l.length - 1]?.type || 'baru', text: '' }])} disabled={rows.length >= 20} className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-ink/20 px-3.5 py-2 text-sm text-ink/65 transition hover:border-moss hover:text-moss disabled:opacity-40"><FiPlus />Tambah baris</button>
        </fieldset>
        <button onClick={send} disabled={busy || !version.trim() || !title.trim() || !filled.length} className="btn flex items-center gap-2"><FiSend />{busy ? 'Mengirim…' : 'Kirim ke semua pengguna'}</button>
      </Card>

      <div className="space-y-4">
        <Card title="Pratinjau">
          <ReleaseCard u={{ version: version || '1.0.0', title: title || 'Judul update', createdAt: '', items: formatChanges(filled.length ? filled : [{ type: 'baru', text: 'Daftar perubahan akan tampil di sini' }]) }} />
        </Card>
        <Card title={`Riwayat update ${list ? `(${list.length})` : ''}`}>
          {!list && <p className="py-4 text-center text-sm text-ink/45">Memuat…</p>}
          <div className="space-y-3">
            {list?.map((u) => (
              <ReleaseCard key={u.id} u={u} action={<button onClick={() => remove(u)} aria-label={`Hapus update v${u.version}`} className={iconBtn}><FiTrash2 /></button>} />
            ))}
            {list && !list.length && <Empty icon={<FiPackage />}>Belum ada update yang dikirim.</Empty>}
          </div>
        </Card>
      </div>
    </section>
  );
}