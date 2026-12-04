'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { FiActivity, FiBell, FiCopy, FiFolder, FiLogOut, FiRefreshCw, FiSearch, FiSend, FiTrash2, FiUsers, FiAlertTriangle, FiX, FiPackage, FiPlus, FiMessageCircle, FiServer, FiCpu, FiShield } from 'react-icons/fi';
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
import { CHANGE_META, CHANGE_TYPES, bumpVersion, formatChanges, type Change, type UpdateRow } from '@/lib/releases';
import { everyVisible } from '@/lib/visible';

type Data = { users: UserRow[]; folders: FolderRow[]; alerts: Alert[]; totals: { users: number; online: number; folders: number; tasks: number; messages: number } };
type Tab = 'ringkas' | 'inbox' | 'user' | 'folder' | 'alert' | 'update' | 'ai' | 'monitor' | 'sistem';
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'ringkas', label: 'Ringkasan', icon: <FiActivity /> }, { id: 'inbox', label: 'Inbox', icon: <FiMessageCircle /> }, { id: 'user', label: 'Pengguna', icon: <FiUsers /> },
  { id: 'folder', label: 'Folder', icon: <FiFolder /> }, { id: 'alert', label: 'Alert', icon: <FiBell /> },
  { id: 'update', label: 'Update', icon: <FiPackage /> }, { id: 'ai', label: 'Token AI', icon: <FiCpu /> }, { id: 'monitor', label: 'Monitor', icon: <FiShield /> }, { id: 'sistem', label: 'Sistem', icon: <FiServer /> },
];
const KIND: Record<string, { emoji: string; label: string }> = { birthday: { emoji: '🎂', label: 'Ulang tahun' }, sleep: { emoji: '🌙', label: 'Pengingat tidur' }, info: { emoji: '📢', label: 'Info' } };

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

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <div className="mr-auto"><h1 className="font-display text-2xl font-semibold">Dashboard Developer</h1><p className="text-sm text-ink/55">Kelola pengguna, folder, alert, dan update TodoFlow</p></div>
        <button onClick={load} className="flex items-center gap-2 rounded-lg border border-ink/15 px-3 py-2 text-sm hover:bg-ink/5"><FiRefreshCw className={spin ? 'animate-spin' : ''} />Muat ulang</button>
        <button onClick={logout} className="flex items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-sm text-rose-500 hover:bg-rose-500/10"><FiLogOut />Keluar</button>
      </header>

      <nav className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-ink/10 bg-card p-1" aria-label="Bagian dashboard">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id} className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-moss text-white' : 'text-ink/65 hover:bg-ink/5'}`}>
            {t.icon}{t.label}
            {t.id === 'folder' && d && <span className="rounded-full bg-black/10 px-1.5 text-[11px]">{d.folders.filter((f) => unusedReasons(f, 60).length).length}</span>}
          </button>
        ))}
      </nav>

      {tab === 'monitor' ? <div key="monitor" className="a-rise"><DevMonitor /></div> : tab === 'ai' ? <div key="ai" className="a-rise"><DevAi /></div> : tab === 'inbox' ? <div key="inbox" className="a-rise"><DevInbox /></div> : tab === 'sistem' ? <div key="sistem" className="a-rise"><DevSystem /></div> : !d ? <p className="py-20 text-center text-sm text-ink/50">Memuat data…</p> : (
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
  const cards: [string, number | string, string, Tab?][] = [
    ['Pengguna', d.totals.users, `${d.totals.online} online sekarang`, 'user'], ['Folder', d.totals.folders, `${unused} tidak terpakai`, 'folder'],
    ['Tugas', d.totals.tasks, 'di semua folder'], ['Pesan grup', d.totals.messages, 'di semua grup'], ['Alert aktif', d.alerts.length, 'terjadwal & terkirim', 'alert'],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map(([t, n, s, to]) => (
        <button key={t} disabled={!to} onClick={() => to && go(to)} className="rounded-2xl border border-ink/10 bg-card p-4 text-left transition enabled:hover:-translate-y-0.5 enabled:hover:border-moss/40">
          <p className="text-xs text-ink/55">{t}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{n}</p><p className="mt-1 text-xs text-ink/50">{s}</p>
        </button>
      ))}
    </div>
  );
}

function Confirm({ title, body, word, onYes, onNo }: { title: string; body: ReactNode; word?: string; onYes: () => void; onNo: () => void }) {
  const [t, setT] = useState(''); const ok = !word || t.trim().toUpperCase() === word;
  return (
    <div className="a-fade fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal onClick={onNo}>
      <div className="a-sheet w-full max-w-md rounded-2xl border border-ink/10 bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-500/15 text-rose-500"><FiAlertTriangle /></span><h3 className="font-semibold">{title}</h3></div>
        <div className="text-sm text-ink/70">{body}</div>
        {word && <input className="inp mt-3" placeholder={`Ketik ${word} untuk melanjutkan`} value={t} onChange={(e) => setT(e.target.value)} autoFocus />}
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onNo} className="rounded-lg px-4 py-2 text-sm hover:bg-ink/5">Batal</button>
          <button onClick={onYes} disabled={!ok} className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-medium text-white hover:bg-rose-600 disabled:opacity-40">Hapus</button>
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
      <div className="relative mb-3 max-w-sm"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" /><input className="inp pl-9" placeholder="Cari nama, email, atau ID…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-ink/10 text-xs text-ink/55"><tr><th className="p-3">Pengguna</th><th className="p-3">ID</th><th className="p-3">Status</th><th className="p-3 text-right">Folder</th><th className="p-3" /></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-ink/5 last:border-0">
                <td className="p-3"><p className="font-medium">{u.name}</p><p className="text-xs text-ink/50">{u.email}</p></td>
                <td className="p-3"><button onClick={() => copy(u.id)} title="Salin ID" className="flex items-center gap-1.5 font-mono text-xs text-ink/60 hover:text-moss">{u.id.slice(0, 8)}…<FiCopy size={12} /></button></td>
                <td className="p-3"><span className="flex items-center gap-2 text-xs"><Dot online={u.online} />{u.online ? 'Online' : u.lastSeen ? ago(u.lastSeen) : 'Belum pernah'}</span></td>
                <td className="p-3 text-right tabular-nums">{u.folders}</td>
                <td className="p-3 text-right"><button onClick={() => setDel(u)} aria-label={`Hapus ${u.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-ink/40 hover:bg-rose-500/10 hover:text-rose-500"><FiTrash2 size={15} /></button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="p-8 text-center text-ink/45">Tidak ada pengguna.</td></tr>}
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
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-2">Tidak aktif lebih dari <input type="number" min={0} max={3650} className="inp !w-20 !py-1" value={days} onChange={(e) => setDays(Math.max(0, Number(e.target.value) || 0))} /> hari</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />Hanya yang tidak terpakai ({unused.length})</label>
        <button onClick={() => setSel(new Set(unused.map((r) => r.f.id)))} className="rounded-lg border border-ink/15 px-3 py-1.5 hover:bg-ink/5">Pilih semua yang tidak terpakai</button>
        <button onClick={() => setAsk(true)} disabled={!chosen.length} className="ml-auto flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 font-medium text-white hover:bg-rose-600 disabled:opacity-40"><FiTrash2 />Hapus terpilih ({chosen.length})</button>
      </div>
      <p className="mb-3 text-xs text-ink/50">Dianggap tidak terpakai: pemilik sudah dihapus, tanpa anggota, grup tim kosong (tanpa tugas &amp; pesan), atau tanpa aktivitas lebih dari batas hari. Folder pribadi milik pengguna aktif tidak pernah dihapus dari sini.</p>
      <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-ink/10 text-xs text-ink/55"><tr><th className="w-10 p-3" /><th className="p-3">Folder</th><th className="p-3">Pemilik</th><th className="p-3 text-right">Anggota</th><th className="p-3 text-right">Tugas</th><th className="p-3 text-right">Pesan</th><th className="p-3">Aktivitas</th><th className="p-3">Status</th></tr></thead>
          <tbody>
            {shown.map(({ f, why }) => (
              <tr key={f.id} className="border-b border-ink/5 last:border-0">
                <td className="p-3"><input type="checkbox" aria-label={`Pilih ${f.name}`} disabled={!why.length} checked={sel.has(f.id)} onChange={() => toggle(f.id)} /></td>
                <td className="p-3"><p className="font-medium">{f.name}</p><p className="text-xs text-ink/50">{f.type === 'team' ? `Tim · ${f.visibility === 'public' ? 'publik' : 'privat'}` : 'Pribadi'} · {f.code}</p></td>
                <td className="p-3 text-ink/70">{f.ownerName}</td>
                <td className="p-3 text-right tabular-nums">{f.members}</td><td className="p-3 text-right tabular-nums">{f.tasks}</td><td className="p-3 text-right tabular-nums">{f.messages}</td>
                <td className="p-3 text-xs text-ink/60">{f.lastActivity ? ago(f.lastActivity) : '—'}</td>
                <td className="p-3">{why.length ? <div className="flex flex-wrap gap-1">{why.map((w) => <span key={w} className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-400">{w}</span>)}</div> : <span className="text-xs text-emerald-600 dark:text-emerald-400">Terpakai</span>}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={8} className="p-8 text-center text-ink/45">Tidak ada folder yang tidak terpakai. 🎉</td></tr>}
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
    <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-4 rounded-2xl border border-ink/10 bg-card p-5">
        <h2 className="font-semibold">Kirim alert</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Jenis alert">
          {Object.entries(KIND).map(([k, v]) => <button key={k} role="radio" aria-checked={kind === k} onClick={() => pick(k)} className={`rounded-full border px-3 py-1.5 text-sm ${kind === k ? 'border-moss bg-moss/15 text-moss' : 'border-ink/15 hover:bg-ink/5'}`}>{v.emoji} {v.label}</button>)}
        </div>
        <label className="block text-sm"><span className="mb-1 block text-ink/70">Judul</span><input className="inp" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block text-sm"><span className="mb-1 block text-ink/70">Pesan <span className="text-ink/40">({'{nama}'} diganti nama penerima)</span></span><textarea className="inp min-h-24" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <label className="block text-sm"><span className="mb-1 block text-ink/70">Penerima</span>
          <select className="inp" value={target} onChange={(e) => setTarget(e.target.value)}><option value="all">Semua pengguna</option>{d.users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}</select></label>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />Ulangi setiap hari pukul</label>
          <input type="time" className="inp !w-32 !py-1" disabled={!repeat} value={time} onChange={(e) => setTime(e.target.value)} />
          <span className="text-xs text-ink/45">mengikuti jam perangkat penerima</span>
        </div>
        <button onClick={send} disabled={busy || !title.trim() || !message.trim()} className="btn flex items-center gap-2"><FiSend />{busy ? 'Mengirim…' : repeat ? 'Jadwalkan' : 'Kirim sekarang'}</button>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-ink/10 bg-card p-5">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-ink/45">Pratinjau</p>
          <div className="rounded-xl bg-moss/10 p-4"><p className="font-semibold">{title || 'Judul alert'}</p><p className="mt-1 whitespace-pre-wrap text-sm text-ink/75">{(message || 'Isi pesan…').replace(/\{nama\}/gi, 'Budi')}</p></div>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-card p-5">
          <h2 className="mb-3 font-semibold">Alert aktif ({d.alerts.length})</h2>
          <ul className="space-y-2">
            {d.alerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-xl border border-ink/10 p-3 text-sm">
                <span className="text-xl">{KIND[a.kind]?.emoji || '📢'}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.title}</p><p className="text-xs text-ink/50">{a.target === 'all' ? 'Semua pengguna' : nameOf(a.target)} · {a.daily ? `harian ${a.daily}` : `kedaluwarsa ${a.expiresAt && Date.parse(a.expiresAt) < Date.now() ? 'sudah' : ago(a.createdAt)}`}</p></div>
                <button onClick={() => remove(a)} aria-label="Hapus alert" className="grid h-8 w-8 place-items-center rounded-lg text-ink/40 hover:bg-rose-500/10 hover:text-rose-500"><FiX /></button>
              </li>
            ))}
            {!d.alerts.length && <li className="py-4 text-center text-sm text-ink/45">Belum ada alert.</li>}
          </ul>
        </div>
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
    <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-4 rounded-2xl border border-ink/10 bg-card p-5">
        <div><h2 className="font-semibold">Kirim update terbaru</h2><p className="text-xs text-ink/50">Tampil sebagai notifikasi ke semua pengguna dan tersimpan di Notifikasi &gt; Update.</p></div>
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <label className="block text-sm"><span className="mb-1 block text-ink/70">Versi</span><input className="inp" maxLength={20} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0.0" /></label>
          <label className="block text-sm"><span className="mb-1 block text-ink/70">Judul update</span><input className="inp" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="mis. Chat lebih lengkap" /></label>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm text-ink/70">Apa saja yang diperbarui <span className="text-ink/40">({filled.length}/20)</span></legend>
          {rows.map((r, i) => (
            <div key={i} className="flex flex-col gap-2 sm:flex-row">
              <select className="inp !w-full shrink-0 !py-2 sm:!w-36" aria-label={`Jenis perubahan ${i + 1}`} value={r.type} onChange={(e) => setRow(i, { type: e.target.value as Change['type'] })}>
                {CHANGE_TYPES.map((t) => <option key={t} value={t}>{CHANGE_META[t].label}</option>)}
              </select>
              <div className="flex min-w-0 flex-1 gap-2">
                <input className="inp min-w-0 flex-1 !py-2" maxLength={160} aria-label={`Isi perubahan ${i + 1}`} value={r.text} onChange={(e) => setRow(i, { text: e.target.value })} placeholder="Tulis perubahan…" />
                <button type="button" onClick={() => setRows((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [{ type: 'baru', text: '' }]))} aria-label={`Hapus baris ${i + 1}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink/40 hover:bg-rose-500/10 hover:text-rose-500"><FiX /></button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setRows((l) => [...l, { type: l[l.length - 1]?.type || 'baru', text: '' }])} disabled={rows.length >= 20} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-ink/20 px-3 py-1.5 text-sm text-ink/65 transition hover:border-moss hover:text-moss disabled:opacity-40"><FiPlus />Tambah baris</button>
        </fieldset>
        <button onClick={send} disabled={busy || !version.trim() || !title.trim() || !filled.length} className="btn flex items-center gap-2"><FiSend />{busy ? 'Mengirim…' : 'Kirim ke semua pengguna'}</button>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-ink/10 bg-card p-5">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-ink/45">Pratinjau</p>
          <ReleaseCard u={{ version: version || '1.0.0', title: title || 'Judul update', createdAt: '', items: formatChanges(filled.length ? filled : [{ type: 'baru', text: 'Daftar perubahan akan tampil di sini' }]) }} />
        </div>
        <div className="rounded-2xl border border-ink/10 bg-card p-5">
          <h2 className="mb-3 font-semibold">Riwayat update {list ? `(${list.length})` : ''}</h2>
          {!list && <p className="py-4 text-center text-sm text-ink/45">Memuat…</p>}
          <div className="space-y-3">
            {list?.map((u) => (
              <ReleaseCard key={u.id} u={u} action={<button onClick={() => remove(u)} aria-label={`Hapus update v${u.version}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/40 hover:bg-rose-500/10 hover:text-rose-500"><FiTrash2 /></button>} />
            ))}
            {list && !list.length && <p className="py-4 text-center text-sm text-ink/45">Belum ada update yang dikirim.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
