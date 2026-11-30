'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type MouseEvent as RMouse } from 'react';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { useRouter } from 'next/navigation';
import { LiveClock, WeatherCard } from '@/components/WxWidgets';
import { everyVisible } from '@/lib/visible';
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

/* muncul saat di-scroll (fallback: muncul saat dimuat) */
.dh-view{opacity:0;animation:dh-rise .8s cubic-bezier(.2,.8,.2,1) forwards}
@supports (animation-timeline:view()){
  .dh-view{opacity:1;animation:dh-rise linear both;animation-timeline:view();animation-range:entry 0% entry 45%}
}

@keyframes dh-card{from{opacity:0;transform:translateY(30px) scale(.94)}to{opacity:1;transform:none}}
.dh-card{opacity:0;animation:dh-card .75s cubic-bezier(.34,1.3,.64,1) forwards}

@keyframes dh-word{from{opacity:0;transform:translateY(.5em) rotate(2deg)}to{opacity:1;transform:none}}
.dh-word{display:inline-block;opacity:0;animation:dh-word .7s cubic-bezier(.2,.8,.2,1) forwards}

@keyframes dh-float{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-18px,14px) scale(1.12)}}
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

@keyframes dh-shine{to{background-position:-200% 0}}
.dh-shine{background-size:200% 100%;animation:dh-shine 5s ease-in-out 2}

@keyframes dh-ping{0%{box-shadow:0 0 0 0 rgb(var(--moss,60 110 80)/.55)}100%{box-shadow:0 0 0 8px transparent}}
.dh-ping{animation:dh-ping 1.8s ease-out infinite}

@keyframes dh-stripes{to{background-position:40px 0}}
.dh-stripes{background-image:repeating-linear-gradient(135deg,rgb(245 158 11/.08) 0 10px,transparent 10px 20px);background-size:40px 40px;animation:dh-stripes 2.4s linear infinite}

@keyframes dh-skel{to{transform:translateX(100%)}}
.dh-skel{position:relative;overflow:hidden}
.dh-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgb(var(--ink,20 20 20)/.08),transparent);animation:dh-skel 1.4s infinite}

.dh-dots{background-image:radial-gradient(rgb(var(--ink,20 20 20)/.13) 1px,transparent 1px);background-size:20px 20px;mask-image:radial-gradient(ellipse at 80% 0%,#000 10%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 80% 0%,#000 10%,transparent 70%)}

/* latar hero: gradien statis, tanpa blur dan tanpa animasi */
.dh-aurora{background:radial-gradient(55% 90% at 100% 0%,rgb(var(--moss,60 110 80)/.2),transparent 65%),radial-gradient(45% 80% at 25% 115%,rgb(var(--accent,245 158 11)/.16),transparent 65%),radial-gradient(40% 70% at 0% 100%,rgb(14 165 233/.1),transparent 70%)}

/* cahaya mengikuti kursor + miring 3D */
.dh-spot{position:relative}
.dh-spot::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(340px circle at var(--mx,50%) var(--my,50%),rgb(var(--moss,60 110 80)/.17),transparent 60%)}
.dh-spot:hover::after{opacity:1}
.dh-tilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translateY(var(--ty,0px));transition:transform .25s ease-out,box-shadow .3s,border-color .3s;will-change:transform}
.group:hover .dh-tilt{--ty:-5px}

@media (prefers-reduced-motion:reduce){
  .dh-rise,.dh-card,.dh-word,.dh-view{opacity:1;animation:none;filter:none}
  .dh-float,.dh-bob,.dh-msg,.dh-shake,.dh-spin,.dh-pop,.dh-shine,.dh-ping,.dh-stripes,.dh-skel::after{animation:none!important}
  .dh-tilt{transform:none!important}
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
// Jumlah anggota: tampil "10+" bila lebih dari 10
const many = (n: number) => (n > 10 ? '10+' : String(n));
// Folder pribadi selalu hijau, folder tim dapat warna dari ID-nya
const toneOf = (w: Ws) => (isTeam(w) ? TONES[(hash(w.id) % 4) + 1] : TONES[0]);

// Posisi kursor untuk cahaya; tilt hanya bila tilt=true
const spot = (e: RMouse<HTMLElement>, tilt = false) => {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  el.style.setProperty('--mx', `${x}px`);
  el.style.setProperty('--my', `${y}px`);
  if (tilt) {
    el.style.setProperty('--ry', `${(x / r.width - 0.5) * 7}deg`);
    el.style.setProperty('--rx', `${(y / r.height - 0.5) * -7}deg`);
  }
};
const unTilt = (e: RMouse<HTMLElement>) => {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
};

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(to); return; }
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
  'min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper/80 px-4 py-3 text-sm outline-none transition duration-200 placeholder:text-ink/40 hover:border-moss/50 focus:border-moss focus:bg-paper focus:ring-4 focus:ring-moss/20';

function FormCard({
  icon, title, desc, tone, delay, children,
}: {
  icon: ReactNode; title: string; desc: string; tone: (typeof TONES)[number]; delay: number; children: ReactNode;
}) {
  return (
    <section
      onMouseMove={spot}
      className="dh-rise dh-spot group relative overflow-hidden rounded-3xl border border-ink/10 bg-card/90 p-5 shadow-[0_10px_30px_-14px] shadow-black/30 backdrop-blur transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-20px] md:p-6"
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
      <div className="relative z-10 mt-5">{children}</div>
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
      className={`group/btn relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-3 text-sm font-medium text-white shadow-[0_8px_20px_-8px] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-95 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 ${bg}`}
    >
      <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover/btn:translate-x-full" />
      <span className="relative flex items-center gap-2">
        {busy ? <span className="dh-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" /> : icon}
        <span className="hidden sm:inline">{label}</span>
      </span>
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

  const greetWords = [...greet.split(' ').map((w) => w), `${first}.`];

  return (
    <div className="space-y-8">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Sapaan */}
      <header className="dh-rise relative isolate overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_14px_40px_-18px] shadow-black/30 sm:rounded-[2rem] sm:p-6 md:p-8">
        {/* latar statis (tanpa blur / animasi) supaya ringan */}
        <div aria-hidden className="dh-aurora pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden className="dh-dots pointer-events-none absolute inset-0 -z-10" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="min-w-0">
            <p className="inline-flex h-7 items-center gap-2 rounded-full border border-ink/10 bg-paper/80 px-3 text-xs capitalize text-ink/70 sm:text-sm">
              <span className="dh-ping h-2 w-2 rounded-full bg-moss" />
              {today || ' '}
            </p>
            <h1 key={greet} className="mt-3 font-display text-3xl font-semibold leading-[1.08] tracking-tight [text-wrap:balance] sm:text-4xl md:text-5xl">
              {greetWords.map((w, i) => {
                const last = i === greetWords.length - 1;
                return (
                  <span key={i} className="dh-word mr-[0.25em]" style={{ animationDelay: `${120 + i * 110}ms` }}>
                    {last ? <em className="dh-shine bg-gradient-to-r from-moss via-accent to-moss bg-clip-text pr-1 text-transparent">{w}</em> : w}
                  </span>
                );
              })}
            </h1>
            <p className="dh-rise mt-2 max-w-md text-sm text-ink/65 sm:mt-3 sm:text-base" style={{ animationDelay: '500ms' }}>
              {folders.length > 0 ? 'Pilih folder untuk mulai bekerja, atau buat dan gabung folder baru.' : 'Buat folder pertamamu, atau gabung lewat ID tim.'}
            </p>
          </div>

          {/* HP: 3 kolom selebar layar. Layar lebar: berjejer di kanan */}
          <dl className="grid grid-cols-3 gap-2.5 sm:gap-3 md:flex">
            {(
              [
                ['Folder', folders.length, FiFolder],
                ['Tim', teams, FiUsers],
                ['Pribadi', personal, FiUser],
              ] as [string, number, typeof FiFolder][]
            ).map(([label, n, I], i) => (
              <div
                key={label}
                className="dh-card group min-w-0 rounded-2xl bg-paper/80 px-3 py-2.5 ring-1 ring-moss/15 transition duration-300 hover:-translate-y-1 hover:bg-moss/10 hover:ring-moss/40 sm:px-4 md:min-w-[4.75rem]"
                style={{ animationDelay: `${300 + i * 90}ms` }}
              >
                <I size={14} className="mb-1 text-moss/70 transition duration-300 group-hover:-rotate-12 group-hover:scale-125" />
                <dd className="font-display text-xl font-semibold text-moss sm:text-2xl">
                  <CountUp to={n} />
                </dd>
                <dt className="truncate text-[11px] text-ink/60">{label}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* Waktu perangkat + cuaca di lokasi pengguna */}
        <div className="relative mt-5 grid gap-3 sm:mt-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <LiveClock delay={420} />
          <WeatherCard delay={520} />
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
        <section aria-label="Permintaan bergabung" className="dh-rise dh-stripes space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <h2 className="flex items-center gap-2 text-sm font-medium text-amber-600 dark:text-amber-300"><FiClock size={16} className="dh-spin [animation-duration:6s]" />Menunggu persetujuan admin <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs">{requests.length}</span></h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="dh-msg flex items-center gap-3 rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-ink/10 transition hover:ring-amber-500/40">
                <FiLock className="shrink-0 text-amber-500" size={15} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.wsName}</span>
                <button type="button" disabled={cancelling === r.id} onClick={() => cancelReq(r)} className="rounded-lg px-2.5 py-1.5 text-xs text-ink/60 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-95 disabled:opacity-50">Batalkan</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Alat: cari + filter (menempel di atas saat scroll) */}
      {folders.length > 0 && (
        <div className="dh-rise sticky top-3 z-20 flex flex-wrap items-center gap-3 rounded-3xl border border-ink/10 bg-paper/70 p-2.5 shadow-[0_10px_30px_-16px] shadow-black/30 backdrop-blur-xl" style={{ animationDelay: '260ms' }}>
          <label className="group relative min-w-[14rem] flex-1">
            <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 transition duration-300 group-focus-within:scale-110 group-focus-within:text-moss" />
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
                className="dh-pop absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition hover:bg-moss/10 hover:text-moss"
              >
                <FiX size={14} />
              </button>
            )}
          </label>

          <div role="tablist" aria-label="Filter folder" className="relative grid grid-cols-3 gap-1 rounded-2xl bg-moss/[0.07] p-1 ring-1 ring-moss/10">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-moss shadow-md shadow-moss/40 transition-transform duration-500 ease-[cubic-bezier(.34,1.4,.64,1)]"
              style={{ transform: `translateX(${chipIdx * 100}%)` }}
            />
            {chips.map(([f, label, n]) => {
              const on = filter === f;
              return (
                <button
                  key={f}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(f)}
                  className={`relative z-10 flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors duration-300 active:scale-95 ${
                    on ? 'text-white' : 'text-ink/65 hover:text-moss'
                  }`}
                >
                  {label}
                  <span className={`rounded-full px-1.5 font-mono text-[11px] transition-colors ${on ? 'bg-white/25' : 'bg-moss/10 text-moss'}`}>{n}</span>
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
                <div className="group relative block pt-4" onMouseMove={(e) => spot(e, true)} onMouseLeave={unTilt}>
                  {/* kertas yang mengintip saat di-hover */}
                  <span
                    aria-hidden
                    className="absolute inset-x-6 top-2 h-8 -rotate-1 rounded-lg border border-ink/10 bg-paper transition-transform duration-300 group-hover:-translate-y-2 group-hover:rotate-2"
                  />
                  {/* tab folder */}
                  <span aria-hidden className={`absolute left-5 top-0 h-5 w-20 rounded-t-xl ${t.bar} transition-transform duration-300 group-hover:-translate-y-1.5`} />

                  <div
                    className={`dh-tilt dh-spot relative overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 group-hover:shadow-[0_26px_50px_-18px] group-focus-within:ring-4 group-focus-within:ring-moss/30 ${t.glow} ${t.ring}`}
                  >
                    {/* garis warna menyapu di bawah kartu */}
                    <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100 ${t.bar}`} />

                    <div className="flex items-start">
                      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.soft} ${t.text} transition duration-300 group-hover:-rotate-6 group-hover:scale-110`}>
                        <FiFolder size={22} />
                      </span>
                      <FiArrowUpRight className="ml-auto text-ink/30 transition duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:scale-125 group-hover:text-moss" size={20} />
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
                        {isTeam(w) ? (w.members != null ? `Tim · ${many(w.members)} anggota` : 'Tim') : 'Pribadi'}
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
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-moss/10 text-moss transition duration-500 group-hover:rotate-90 group-hover:scale-110 group-hover:bg-moss group-hover:text-white">
                  <FiPlus size={22} />
                </span>
                <span className="font-display text-lg font-semibold">Folder baru</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {/* Jelajahi grup publik */}
      <section aria-labelledby="jelajah" className="dh-view space-y-4">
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
            {[0, 1, 2].map((i) => <li key={i} className="dh-skel h-36 rounded-3xl border border-ink/10 bg-ink/5" style={{ animationDelay: `${i * 120}ms` }} />)}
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
                  <div
                    onMouseMove={(e) => spot(e, true)}
                    onMouseLeave={unTilt}
                    className="group h-full"
                  >
                    <div className={`dh-tilt dh-spot relative flex h-full flex-col overflow-hidden rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 group-hover:shadow-[0_24px_48px_-18px] ${t.glow} ${t.ring}`}>
                      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100 ${t.bar}`} />
                      <div className="flex items-start gap-3">
                        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${t.soft} ${t.text} transition duration-300 group-hover:-rotate-6 group-hover:scale-110`}><FiGlobe size={20} /></span>
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-lg font-semibold">{g.name}</h3>
                          <p className="flex items-center gap-1.5 text-xs text-ink/55"><FiUsers size={12} />{many(g.members)} anggota</p>
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-2 flex-1 text-sm text-ink/60">{g.description || 'Belum ada deskripsi.'}</p>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => send('pub-' + g.id, { joinId: g.id })}
                        className={`group/btn relative z-10 mt-4 inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-8px] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-95 disabled:cursor-wait disabled:opacity-70 ${t.bar} ${t.glow.replace('group-hover:', '')}`}
                      >
                        <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover/btn:translate-x-full" />
                        <span className="relative flex items-center gap-2">
                          {joining ? <span className="dh-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" /> : <FiLogIn size={16} />}
                          {joining ? 'Bergabung…' : 'Gabung grup'}
                        </span>
                      </button>
                    </div>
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