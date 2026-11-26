'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { useRouter } from 'next/navigation';
import {
  FiFolder, FiFolderPlus, FiUsers, FiUser, FiArrowUpRight, FiSearch, FiX, FiCommand, FiPlus, FiLogIn, FiAlertCircle, FiCopy, FiCheck, FiGlobe, FiLock, FiCompass, FiRefreshCw, FiClock,
} from 'react-icons/fi';

type Ws = { id: string; name: string; type: string; code?: string; members?: number; visibility?: string; description?: string };
type Out = { id: string; workspaceId: string; wsName: string; createdAt: string };
type Pub = { id: string; name: string; description: string; members: number };
type Filter = 'all' | 'personal' | 'team';
type Busy = null | 'create' | 'join' | string;

const CSS = `
@keyframes dh-rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
.dh-rise{opacity:0;animation:dh-rise .8s cubic-bezier(.2,.8,.2,1) forwards}

@keyframes dh-card{from{opacity:0;transform:translateY(28px) scale(.95)}to{opacity:1;transform:none}}
.dh-card{opacity:0;animation:dh-card .7s cubic-bezier(.34,1.3,.64,1) forwards}

@keyframes dh-float{0%,100%{transform:translate(0,0)}50%{transform:translate(-14px,10px)}}
.dh-float{animation:dh-float 9s ease-in-out infinite}

@keyframes dh-bob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-10px) rotate(3deg)}}
.dh-bob{animation:dh-bob 3.6s ease-in-out infinite}

@keyframes dh-msg{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.dh-msg{animation:dh-msg .4s ease both}

@keyframes dh-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
.dh-shake{animation:dh-shake .45s ease both}

@keyframes dh-spin{to{transform:rotate(360deg)}}
.dh-spin{animation:dh-spin .8s linear infinite}

@keyframes dh-pop{0%{transform:scale(0) rotate(-30deg)}60%{transform:scale(1.3) rotate(6deg)}100%{transform:none}}
.dh-pop{animation:dh-pop .45s cubic-bezier(.34,1.56,.64,1) both}

@media (prefers-reduced-motion:reduce){
  .dh-rise,.dh-card{opacity:1;animation:none}
  .dh-float,.dh-bob,.dh-msg,.dh-shake,.dh-spin,.dh-pop{animation:none!important}
}
`;

const TONES = [
  { bar: 'bg-moss', soft: 'bg-moss/10', text: 'text-moss', glow: 'group-hover:shadow-moss/40', ring: 'group-hover:border-moss/50' },
  { bar: 'bg-amber-500', soft: 'bg-amber-500/10', text: 'text-amber-500', glow: 'group-hover:shadow-amber-500/40', ring: 'group-hover:border-amber-500/50' },
  { bar: 'bg-rose-500', soft: 'bg-rose-500/10', text: 'text-rose-500', glow: 'group-hover:shadow-rose-500/40', ring: 'group-hover:border-rose-500/50' },
  { bar: 'bg-sky-500', soft: 'bg-sky-500/10', text: 'text-sky-500', glow: 'group-hover:shadow-sky-500/40', ring: 'group-hover:border-sky-500/50' },
  { bar: 'bg-violet-500', soft: 'bg-violet-500/10', text: 'text-violet-500', glow: 'group-hover:shadow-violet-500/40', ring: 'group-hover:border-violet-500/50' },
];

const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const isTeam = (w: Ws) => w.type === 'team';
// Folder pribadi selalu hijau, folder tim dapat warna dari ID-nya
const toneOf = (w: Ws) => (isTeam(w) ? TONES[(hash(w.id) % 4) + 1] : TONES[0]);

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min((t - t0) / 900, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

const field =
  'min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper px-4 py-3 text-sm outline-none transition duration-200 placeholder:text-ink/40 hover:border-moss/50 focus:border-moss focus:ring-4 focus:ring-moss/20';

function FormCard({
  icon, title, desc, tone, delay, children,
}: {
  icon: ReactNode; title: string; desc: string; tone: (typeof TONES)[number]; delay: number; children: ReactNode;
}) {
  return (
    <section
      className="dh-rise group relative overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_44px_-18px] md:p-6"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-500 group-focus-within:scale-x-100 group-hover:scale-x-100 ${tone.bar}`} />
      <div className="flex items-start gap-4">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tone.soft} ${tone.text} transition duration-300 group-hover:-rotate-6 group-hover:scale-110`}>{icon}</span>
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <p className="mt-0.5 text-sm text-ink/60">{desc}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Submit({ busy, label, icon, tone }: { busy: boolean; label: string; icon: ReactNode; tone: 'moss' | 'sky' }) {
  const bg = tone === 'moss' ? 'bg-moss shadow-moss/50 focus-visible:ring-moss/30' : 'bg-sky-500 shadow-sky-500/50 focus-visible:ring-sky-500/30';
  return (
    <button
      type="submit"
      disabled={busy}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-[0_8px_20px_-8px] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-95 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 ${bg}`}
    >
      {busy ? <span className="dh-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" /> : icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function ErrorNote({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <p key={msg} role="alert" className="dh-shake mt-3 flex items-start gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-500">
      <FiAlertCircle className="mt-0.5 shrink-0" />
      {msg}
    </p>
  );
}

export default function DashboardHome({ name, folders, requests = [] }: { name: string; folders: Ws[]; requests?: Out[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [greet, setGreet] = useState('Halo');
  const [today, setToday] = useState('');

  const [teamName, setTeamName] = useState('');
  const [code, setCode] = useState('');
  const [errCreate, setErrCreate] = useState('');
  const [errJoin, setErrJoin] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const createRef = useRef<HTMLInputElement>(null);
  const [vis, setVis] = useState<'public' | 'private'>('private');
  const [desc, setDesc] = useState('');

  // Jelajahi grup publik
  const [pub, setPub] = useState<Pub[] | null>(null);
  const [pubQ, setPubQ] = useState('');
  const [pubErr, setPubErr] = useState('');
  const loadPub = async (q = pubQ) => {
    setPub(null); setPubErr('');
    try {
      const res = await fetch('/api/workspaces/public?q=' + encodeURIComponent(q));
      setPub(res.ok ? await res.json() : []);
      if (!res.ok) { setPubErr('Gagal memuat grup publik.'); toast.error('Gagal memuat grup publik.'); }
    } catch { setPub([]); setPubErr('Koneksi bermasalah.'); toast.error('Koneksi bermasalah saat memuat grup publik.'); }
  };
  useEffect(() => { loadPub(''); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { const t = setTimeout(() => loadPub(pubQ), 350); return () => clearTimeout(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pubQ]);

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
    const i = setInterval(() => router.refresh(), 20000);
    return () => clearInterval(i);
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
    () => [...folders].sort((a, b) => Number(isTeam(a)) - Number(isTeam(b)) || a.name.localeCompare(b.name, 'id')),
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

  const openPalette = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));

  const focusCreate = () => {
    createRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => createRef.current?.focus({ preventScroll: true }), 350);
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
    send('create', { name: teamName.trim(), visibility: vis, description: desc.trim() });
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { toast.warning('Isi ID tim dulu.'); return setErrJoin('Isi ID tim dulu.'); }
    send('join', { code: code.trim() });
  };

  return (
    <div className="space-y-8">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Sapaan */}
      <header className="dh-rise relative overflow-hidden rounded-3xl border border-ink/10 bg-card p-6 shadow-[0_10px_30px_-14px] shadow-black/30 md:p-8">
        <div aria-hidden className="dh-float pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-moss/20 blur-3xl" />
        <div aria-hidden className="dh-float pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-accent/20 blur-3xl [animation-delay:-4s]" />

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="h-5 font-mono text-sm capitalize text-moss">{today && `/ ${today}`}</p>
            <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
              {greet}, <em className="text-moss">{first}</em>.
            </h1>
            <p className="mt-3 max-w-md text-ink/65">
              {folders.length > 0 ? 'Pilih folder untuk mulai bekerja, atau buat dan gabung folder baru.' : 'Buat folder pertamamu, atau gabung lewat ID tim.'}
            </p>
          </div>

          <dl className="flex gap-3">
            {(
              [
                ['Folder', folders.length],
                ['Tim', teams],
                ['Pribadi', personal],
              ] as [string, number][]
            ).map(([label, n]) => (
              <div key={label} className="min-w-[4.5rem] rounded-2xl bg-moss/[0.07] px-4 py-2.5 ring-1 ring-moss/10">
                <dd className="font-display text-2xl font-semibold text-moss">
                  <CountUp to={n} />
                </dd>
                <dt className="text-[11px] text-ink/60">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {/* Buat & gabung folder */}
      <div className="grid gap-5 md:grid-cols-2">
        <FormCard
          icon={<FiFolderPlus size={22} />}
          title="Buat folder baru"
          desc="Mulai ruang kerja tim, lalu bagikan ID-nya ke rekan."
          tone={TONES[0]}
          delay={100}
        >
          <form onSubmit={create} noValidate>
            <div className="flex gap-2">
              <input
                ref={createRef}
                className={field}
                placeholder="Nama folder, mis. Tim Produk"
                aria-label="Nama folder baru"
                maxLength={60}
                value={teamName}
                onChange={(e) => {
                  setTeamName(e.target.value);
                  if (errCreate) setErrCreate('');
                }}
              />
              <Submit busy={busy === 'create'} label="Buat folder" icon={<FiPlus size={18} />} tone="moss" />
            </div>
            <input
              className={`${field} mt-2 w-full`}
              placeholder="Deskripsi singkat (opsional)"
              aria-label="Deskripsi grup"
              maxLength={140}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
            <div role="radiogroup" aria-label="Visibilitas grup" className="relative mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-ink/5 p-1">
              <span aria-hidden className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-card shadow-md ring-1 ring-ink/10 transition-transform duration-300 ease-[cubic-bezier(.34,1.4,.64,1)] ${vis === 'public' ? 'translate-x-full' : ''}`} />
              {([['private', 'Privat', FiLock], ['public', 'Publik', FiGlobe]] as const).map(([v, l, I]) => (
                <button key={v} type="button" role="radio" aria-checked={vis === v} onClick={() => setVis(v)} className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium transition-colors ${vis === v ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
                  <I size={14} className={vis === v ? 'dh-pop' : ''} key={String(vis === v)} />{l}
                </button>
              ))}
            </div>
            <p key={vis} className="dh-msg mt-2 text-xs text-ink/55">
              {vis === 'public' ? 'Publik: tampil di Jelajahi dan siapa pun bisa bergabung dengan satu klik.' : 'Privat: tersembunyi. Orang yang punya ID hanya bisa mengajukan permintaan, dan kamu (admin) yang menyetujui.'}
            </p>
            <ErrorNote msg={errCreate} />
          </form>
        </FormCard>

        <FormCard
          icon={<FiLogIn size={22} />}
          title="Gabung folder"
          desc="Punya ID tim dari rekan? Grup publik langsung masuk, grup privat menunggu persetujuan admin."
          tone={TONES[3]}
          delay={180}
        >
          <form onSubmit={join} noValidate>
            <div className="flex gap-2">
              <input
                className={`${field} font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
                placeholder="ID tim"
                aria-label="ID tim untuk gabung"
                autoComplete="off"
                spellCheck={false}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (errJoin) setErrJoin('');
                }}
              />
              <Submit busy={busy === 'join'} label="Gabung" icon={<FiLogIn size={18} />} tone="sky" />
            </div>
            <ErrorNote msg={errJoin} />
          </form>
        </FormCard>
      </div>

      {/* Permintaan gabung yang menunggu persetujuan admin */}
      {requests.length > 0 && (
        <section aria-label="Permintaan bergabung" className="dh-rise space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <h2 className="flex items-center gap-2 text-sm font-medium text-amber-600 dark:text-amber-300"><FiClock size={16} />Menunggu persetujuan admin <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs">{requests.length}</span></h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="dh-msg flex items-center gap-3 rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-ink/10">
                <FiLock className="shrink-0 text-amber-500" size={15} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.wsName}</span>
                <button type="button" disabled={cancelling === r.id} onClick={() => cancelReq(r)} className="rounded-lg px-2.5 py-1.5 text-xs text-ink/60 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-95 disabled:opacity-50">Batalkan</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Alat: cari + filter */}
      {folders.length > 0 && (
        <div className="dh-rise flex flex-wrap items-center gap-3" style={{ animationDelay: '260ms' }}>
          <label className="group relative min-w-[14rem] flex-1">
            <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 transition-colors group-focus-within:text-moss" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari folder…"
              aria-label="Cari folder"
              className="w-full rounded-2xl border border-ink/15 bg-card py-3 pl-11 pr-10 outline-none transition duration-200 hover:border-moss/50 focus:border-moss focus:ring-4 focus:ring-moss/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition hover:bg-moss/10 hover:text-moss"
              >
                <FiX size={14} />
              </button>
            )}
          </label>

          <div role="tablist" aria-label="Filter folder" className="flex gap-1.5 rounded-2xl bg-moss/[0.07] p-1 ring-1 ring-moss/10">
            {chips.map(([f, label, n]) => {
              const on = filter === f;
              return (
                <button
                  key={f}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(f)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-300 active:scale-95 ${
                    on ? 'bg-moss text-white shadow-md shadow-moss/40' : 'text-ink/65 hover:bg-moss/10 hover:text-moss'
                  }`}
                >
                  {label}
                  <span className={`rounded-full px-1.5 font-mono text-[11px] ${on ? 'bg-white/25' : 'bg-moss/10 text-moss'}`}>{n}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={openPalette}
            className="hidden items-center gap-2 rounded-2xl border border-ink/15 px-3.5 py-3 text-sm text-ink/60 transition hover:border-moss/50 hover:bg-moss/10 hover:text-moss md:flex"
            title="Buka palet perintah"
          >
            <FiCommand size={14} />
            <kbd className="font-mono text-xs">Ctrl K</kbd>
          </button>
        </div>
      )}

      {/* Daftar folder */}
      {folders.length === 0 ? (
        <div className="dh-rise flex flex-col items-center rounded-3xl border border-dashed border-ink/20 px-6 py-16 text-center" style={{ animationDelay: '260ms' }}>
          <span className="dh-bob grid h-20 w-20 place-items-center rounded-3xl bg-moss/10 text-moss">
            <FiFolder size={38} />
          </span>
          <h2 className="mt-6 font-display text-2xl font-semibold">Belum ada folder</h2>
          <p className="mt-2 max-w-sm text-sm text-ink/60">Buat folder baru atau gabung lewat ID tim di atas. Folder yang kamu ikuti akan muncul di sini.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="dh-msg flex flex-col items-center py-16 text-center">
          <span className="dh-bob grid h-16 w-16 place-items-center rounded-2xl bg-moss/10 text-moss">
            <FiSearch size={28} />
          </span>
          <p className="mt-5 font-display text-xl font-semibold">Tidak ada folder yang cocok</p>
          <p className="mt-1 text-sm text-ink/60">{query ? `Tidak ada hasil untuk “${query}”.` : 'Belum ada folder di kategori ini.'}</p>
          <button
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            className="mt-5 rounded-xl bg-moss/10 px-4 py-2 text-sm font-medium text-moss transition hover:bg-moss hover:text-white active:scale-95"
          >
            Tampilkan semua
          </button>
        </div>
      ) : (
        <ul key={filter} className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((w, i) => {
            const t = toneOf(w);
            return (
              <li key={w.id} className="dh-card" style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}>
                <div className="group relative block pt-4">
                  {/* kertas yang mengintip saat di-hover */}
                  <span
                    aria-hidden
                    className="absolute inset-x-6 top-2 h-8 -rotate-1 rounded-lg border border-ink/10 bg-paper transition-transform duration-300 group-hover:-translate-y-2 group-hover:rotate-1"
                  />
                  {/* tab folder */}
                  <span aria-hidden className={`absolute left-5 top-0 h-5 w-20 rounded-t-xl ${t.bar} transition-transform duration-300 group-hover:-translate-y-1`} />

                  <div
                    className={`relative rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_22px_44px_-18px] group-focus-within:ring-4 group-focus-within:ring-moss/30 ${t.glow} ${t.ring}`}
                  >
                    <div className="flex items-start">
                      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.soft} ${t.text} transition duration-300 group-hover:-rotate-6 group-hover:scale-110`}>
                        <FiFolder size={22} />
                      </span>
                      <FiArrowUpRight className="ml-auto text-ink/30 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-moss" size={20} />
                    </div>

                    <h3 className="mt-5 truncate font-display text-xl font-semibold">
                      {/* tautan membentang menutupi seluruh kartu, tombol salin ID tetap bisa diklik di atasnya */}
                      <Link href={`/dashboard/${w.id}`} className="after:absolute after:inset-0 after:z-0 focus-visible:outline-none">
                        {w.name}
                      </Link>
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${t.soft} ${t.text}`}>
                        {isTeam(w) ? <FiUsers size={12} /> : <FiUser size={12} />}
                        {isTeam(w) ? (w.members != null ? `Tim · ${w.members} anggota` : 'Tim') : 'Pribadi'}
                      </span>

                      {isTeam(w) && (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${w.visibility === 'public' ? 'bg-sky-500/10 text-sky-500' : 'bg-amber-500/10 text-amber-500'}`}>
                          {w.visibility === 'public' ? <FiGlobe size={12} /> : <FiLock size={12} />}
                          {w.visibility === 'public' ? 'Publik' : 'Privat'}
                        </span>
                      )}

                      {isTeam(w) && (
                        <button
                          type="button"
                          onClick={() => copyId(w.code || w.id)}
                          title="Salin ID tim"
                          aria-label={`Salin ID tim ${w.code || w.id}`}
                          className="relative z-10 inline-flex max-w-full items-center gap-1.5 rounded-full border border-ink/15 px-2.5 py-0.5 font-mono text-xs text-ink/70 transition duration-200 hover:border-moss/50 hover:bg-moss/10 hover:text-moss active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50"
                        >
                          <span className="truncate">{copied === (w.code || w.id) ? 'Tersalin' : `ID: ${w.code || w.id}`}</span>
                          {copied === (w.code || w.id) ? (
                            <FiCheck key="ok" className="dh-pop shrink-0 text-moss" size={12} strokeWidth={3} />
                          ) : (
                            <FiCopy className="shrink-0" size={12} />
                          )}
                        </button>
                      )}
                    </div>
                    {isTeam(w) && w.description && <p className="mt-3 line-clamp-2 text-sm text-ink/60">{w.description}</p>}
                  </div>
                </div>
              </li>
            );
          })}

          {/* Kartu putus-putus: pintasan ke form buat folder */}
          {!query && filter !== 'personal' && (
            <li className="dh-card" style={{ animationDelay: `${Math.min(shown.length, 12) * 60}ms` }}>
              <button
                type="button"
                onClick={focusCreate}
                className="group mt-4 flex h-[calc(100%-1rem)] min-h-[10.5rem] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-ink/20 text-ink/55 transition duration-300 hover:-translate-y-1 hover:border-moss/60 hover:bg-moss/[0.06] hover:text-moss active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-moss/10 text-moss transition duration-500 group-hover:rotate-90 group-hover:scale-110">
                  <FiPlus size={22} />
                </span>
                <span className="font-display text-lg font-semibold">Folder baru</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {/* Jelajahi grup publik */}
      <section aria-labelledby="jelajah" className="dh-rise space-y-4" style={{ animationDelay: '320ms' }}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="dh-bob grid h-11 w-11 place-items-center rounded-2xl bg-sky-500/10 text-sky-500"><FiCompass size={22} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="jelajah" className="font-display text-2xl font-semibold">Jelajahi grup publik</h2>
            <p className="text-sm text-ink/60">Temukan komunitas terbuka dan gabung tanpa perlu ID.</p>
          </div>
          <label className="group relative w-full sm:w-64">
            <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 transition-colors group-focus-within:text-sky-500" />
            <input value={pubQ} onChange={(e) => setPubQ(e.target.value)} placeholder="Cari grup publik…" aria-label="Cari grup publik" className="w-full rounded-2xl border border-ink/15 bg-card py-2.5 pl-11 pr-4 text-sm outline-none transition hover:border-sky-500/50 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20" />
          </label>
          <button type="button" onClick={() => loadPub()} aria-label="Muat ulang" title="Muat ulang" className="grid h-10 w-10 place-items-center rounded-xl text-ink/60 transition hover:bg-sky-500/10 hover:text-sky-500 active:scale-90">
            <FiRefreshCw size={16} className={pub === null ? 'dh-spin' : ''} />
          </button>
        </div>
        <ErrorNote msg={pubErr} />

        {pub === null ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => <li key={i} className="h-36 animate-pulse rounded-3xl border border-ink/10 bg-ink/5" style={{ animationDelay: `${i * 120}ms` }} />)}
          </ul>
        ) : pub.length === 0 ? (
          <div className="dh-msg flex flex-col items-center rounded-3xl border border-dashed border-ink/20 px-6 py-10 text-center">
            <FiGlobe size={28} className="dh-bob text-sky-500" />
            <p className="mt-3 font-display text-lg font-semibold">{pubQ ? 'Tidak ada grup yang cocok' : 'Belum ada grup publik baru'}</p>
            <p className="mt-1 text-sm text-ink/60">{pubQ ? `Tidak ada hasil untuk “${pubQ}”.` : 'Buat grup publik pertama dengan memilih “Publik” di form atas.'}</p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pub.map((g, i) => {
              const t = TONES[(hash(g.id) % 4) + 1];
              const joining = busy === 'pub-' + g.id;
              return (
                <li key={g.id} className="dh-card" style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}>
                  <div className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_44px_-18px] ${t.glow} ${t.ring}`}>
                    <span aria-hidden className={`absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100 ${t.bar}`} />
                    <div className="flex items-start gap-3">
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${t.soft} ${t.text} transition duration-300 group-hover:-rotate-6 group-hover:scale-110`}><FiGlobe size={20} /></span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-lg font-semibold">{g.name}</h3>
                        <p className="flex items-center gap-1.5 text-xs text-ink/55"><FiUsers size={12} />{g.members} anggota</p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 flex-1 text-sm text-ink/60">{g.description || 'Belum ada deskripsi.'}</p>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => send('pub-' + g.id, { joinId: g.id })}
                      className={`mt-4 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-8px] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-95 disabled:cursor-wait disabled:opacity-70 ${t.bar} ${t.glow.replace('group-hover:', '')}`}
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
    </div>
  );
}