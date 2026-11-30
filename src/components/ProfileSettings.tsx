'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { useRouter } from 'next/navigation';
import { FiCheck, FiAlertCircle, FiSun, FiMoon, FiMonitor, FiLogOut, FiUsers, FiUser, FiArrowUpRight, FiCommand } from 'react-icons/fi';
import { updateProfile, type ProfileState } from '@/app/dashboard/pengaturan/actions';
import { LOGOUT_URL, AVATARS, AVATAR_KEY } from './BottomBar';
import NotifySettings from './NotifySettings';

type Ws = { id: string; name: string; type: string };
type Mode = 'light' | 'dark' | 'system';

const CSS = `
@keyframes ps-rise{from{opacity:0;transform:translateY(22px) scale(.985)}to{opacity:1;transform:none}}
.ps-rise{opacity:0;animation:ps-rise .8s cubic-bezier(.2,.8,.2,1) forwards}

@keyframes ps-pop{0%{transform:scale(.5) rotate(-10deg)}60%{transform:scale(1.1) rotate(3deg)}100%{transform:none}}
.ps-pop{animation:ps-pop .5s cubic-bezier(.34,1.56,.64,1) both}

@keyframes ps-msg{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
.ps-msg{animation:ps-msg .4s ease both}

@keyframes ps-spin{to{transform:rotate(360deg)}}
.ps-spin{animation:ps-spin .8s linear infinite}
.ps-orbit{animation:ps-spin 24s linear infinite}

@keyframes ps-float{0%,100%{transform:translate(0,0)}50%{transform:translate(-14px,10px)}}
.ps-float{animation:ps-float 9s ease-in-out infinite}

@keyframes ps-row{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}
.ps-row{opacity:0;animation:ps-row .5s cubic-bezier(.2,.8,.2,1) forwards}

@keyframes ps-drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.ps-drain{transform-origin:left;animation:ps-drain 4s linear forwards}

@keyframes ps-saved{0%{box-shadow:0 0 0 0 rgb(0 0 0/0)}}
.ps-check{animation:ps-pop .45s cubic-bezier(.34,1.56,.64,1) both}

@media (prefers-reduced-motion:reduce){
  .ps-rise,.ps-row{opacity:1;animation:none}
  .ps-pop,.ps-msg,.ps-spin,.ps-orbit,.ps-float,.ps-drain,.ps-check{animation:none!important}
}
`;

const card =
  'rounded-3xl border border-ink/10 bg-card p-5 shadow-[0_10px_30px_-14px] shadow-black/30 transition duration-300 hover:-translate-y-0.5 hover:border-moss/40 hover:shadow-[0_20px_44px_-18px] hover:shadow-moss/40 md:p-6';

function Section({ title, desc, delay, children }: { title: string; desc?: string; delay: number; children: ReactNode }) {
  return (
    <section className={`ps-rise ${card}`} style={{ animationDelay: `${delay}ms` }}>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {desc && <p className="mt-1 text-sm text-ink/65">{desc}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const dur = 900;
    const step = (t: number) => {
      const p = Math.min((t - t0) / dur, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

const THEMES: [Mode, string, typeof FiSun][] = [
  ['light', 'Terang', FiSun],
  ['dark', 'Gelap', FiMoon],
  ['system', 'Sistem', FiMonitor],
];

function applyTheme(mode: Mode) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  try {
    if (mode === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', mode);
  } catch {}
}

const kbd = 'rounded-md border border-ink/15 bg-moss/10 px-2 py-0.5 font-mono text-xs text-moss';

/* Harus berada di dalam <form> agar useFormStatus bisa membaca status kirim */
function FormFooter({ dirty, state }: { dirty: boolean; state: ProfileState }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <button
        disabled={!dirty || pending}
        className="inline-flex items-center gap-2 rounded-xl bg-moss px-5 py-2.5 font-medium text-white shadow-[0_8px_20px_-8px] shadow-moss/70 transition duration-300 enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 enabled:active:translate-y-0 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
      >
        {pending && <span className="ps-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" />}
        {pending ? 'Menyimpan…' : 'Simpan perubahan'}
      </button>

      {state.message && !pending && (
        <p key={state.message} className={`ps-msg flex items-center gap-2 text-sm ${state.ok ? 'text-moss' : 'text-rose-500'}`} role="status">
          <span className={`ps-check grid h-5 w-5 place-items-center rounded-full ${state.ok ? 'bg-moss text-white' : 'bg-rose-500 text-white'}`}>
            {state.ok ? <FiCheck size={12} strokeWidth={3} /> : <FiAlertCircle size={12} />}
          </span>
          {state.message}
        </p>
      )}
    </div>
  );
}

export default function ProfileSettings({ name, email, workspaces }: { name: string; email?: string; workspaces: Ws[] }) {
  const router = useRouter();
  const [state, action] = useFormState<ProfileState, FormData>(updateProfile, { ok: false, message: '' });
  useEffect(() => {
    if (state.message) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
  const [value, setValue] = useState(name);
  const [mode, setMode] = useState<Mode>('system');
  const [av, setAv] = useState(0);
  const [stage, setStage] = useState<'idle' | 'confirm' | 'leaving'>('idle');

  useEffect(() => {
    try {
      const t = localStorage.getItem('theme');
      setMode(t === 'dark' || t === 'light' ? t : 'system');
      const v = Number(localStorage.getItem(AVATAR_KEY));
      setAv(v >= 0 && v < AVATARS.length ? v : 0);
    } catch {}
  }, []);

  // Konfirmasi keluar otomatis batal setelah 4 detik
  useEffect(() => {
    if (stage !== 'confirm') return;
    const t = setTimeout(() => setStage('idle'), 4000);
    return () => clearTimeout(t);
  }, [stage]);

  const pickAvatar = (i: number) => {
    setAv(i);
    try {
      localStorage.setItem(AVATAR_KEY, String(i));
    } catch {}
    window.dispatchEvent(new Event(AVATAR_KEY));
  };

  const initial = value.trim().charAt(0).toUpperCase() || '?';
  const dirty = value.trim().replace(/\s+/g, ' ') !== name;
  const teams = workspaces.filter((w) => w.type === 'team').length;
  const personal = workspaces.length - teams;

  const logout = () => {
    setStage('leaving');
    fetch(LOGOUT_URL, { method: 'POST' }).finally(() => router.push('/login'));
  };

  const stats: [string, number][] = [
    ['Ruang kerja', workspaces.length],
    ['Tim', teams],
    ['Pribadi', personal],
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Kartu profil */}
      <header className="ps-rise relative overflow-hidden rounded-3xl border border-ink/10 bg-card p-6 shadow-[0_10px_30px_-14px] shadow-black/30 md:p-8">
        <div aria-hidden className="ps-float pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-moss/20 blur-3xl" />
        <div aria-hidden className="ps-float pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-accent/20 blur-3xl [animation-delay:-4s]" />

        <div className="relative flex items-center gap-5 md:gap-6">
          <div className="relative h-24 w-24 shrink-0">
            <span aria-hidden className="ps-orbit absolute -inset-2 rounded-[1.9rem] border-2 border-dashed border-moss/50" />
            <div
              key={initial + av}
              className={`ps-pop grid h-24 w-24 place-items-center rounded-3xl font-display text-5xl font-semibold text-white shadow-lg shadow-black/25 transition-colors duration-500 ${AVATARS[av]}`}
            >
              {initial}
            </div>
          </div>

          <div className="min-w-0">
            <p className="font-mono text-sm text-moss">/ pengaturan</p>
            <h1 className="truncate font-display text-3xl font-semibold tracking-tight md:text-4xl">{value.trim() || 'Profilmu'}</h1>
            {email && <p className="truncate text-sm text-ink/60">{email}</p>}
          </div>
        </div>

        <dl className="relative mt-7 grid grid-cols-3 gap-3">
          {stats.map(([label, n], i) => (
            <div key={label} className="ps-row rounded-2xl bg-moss/[0.07] px-4 py-3 ring-1 ring-moss/10" style={{ animationDelay: `${300 + i * 90}ms` }}>
              <dd className="font-display text-3xl font-semibold text-moss">
                <CountUp to={n} />
              </dd>
              <dt className="text-xs text-ink/60">{label}</dt>
            </div>
          ))}
        </dl>
      </header>

      <Section title="Profil" desc="Nama ini yang dilihat rekan satu timmu." delay={120}>
        <form action={action} className="space-y-5">
          <div>
            <label htmlFor="name" className="mb-1.5 flex items-center justify-between text-sm font-medium">
              Nama tampilan
              <span className={`font-mono text-xs transition-colors ${value.length > 40 ? 'text-rose-500' : 'text-ink/45'}`}>{value.length}/40</span>
            </label>
            <input
              id="name"
              name="name"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={60}
              autoComplete="name"
              className="w-full rounded-xl border border-ink/15 bg-paper px-4 py-2.5 outline-none transition duration-200 hover:border-moss/50 focus:border-moss focus:ring-4 focus:ring-moss/20"
            />
          </div>

          {email && (
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input id="email" value={email} readOnly className="w-full cursor-not-allowed rounded-xl border border-transparent bg-moss/[0.07] px-4 py-2.5 text-ink/60 outline-none" />
            </div>
          )}

          <div>
            <p className="mb-2 text-sm font-medium">Warna avatar</p>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Warna avatar">
              {AVATARS.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={av === i}
                  aria-label={`Warna ${i + 1}`}
                  onClick={() => pickAvatar(i)}
                  className={`h-9 w-9 rounded-full ${c} transition duration-300 hover:scale-110 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 ${
                    av === i ? 'scale-110 ring-4 ring-card outline outline-2 outline-offset-0 outline-moss' : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  {av === i && <FiCheck className="ps-check mx-auto text-white" size={16} strokeWidth={3} />}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink/50">Warna disimpan di perangkat ini.</p>
          </div>

          <FormFooter dirty={dirty} state={state} />
        </form>
      </Section>

      <Section title="Tampilan" desc="Pilihan ini tersimpan di perangkat ini." delay={200}>
        <div role="radiogroup" aria-label="Tema" className="relative grid grid-cols-3 rounded-2xl bg-moss/[0.07] p-1 ring-1 ring-moss/10">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(33.333%-0.1667rem)] rounded-xl bg-moss shadow-md shadow-moss/40 transition-transform duration-500 ease-[cubic-bezier(.34,1.4,.64,1)]"
            style={{ transform: `translateX(${THEMES.findIndex(([m]) => m === mode) * 100}%)` }}
          />
          {THEMES.map(([m, label, Icon]) => {
            const on = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setMode(m);
                  applyTheme(m);
                }}
                className={`group relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors duration-300 ${on ? 'text-white' : 'text-ink/60 hover:text-moss'}`}
              >
                <Icon className={`transition-transform duration-500 ${on ? 'rotate-[360deg]' : 'group-hover:rotate-12'}`} />
                {label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Notifikasi" desc="Suara dan pengingat untuk chat, alert, dan tenggat. Tersimpan di perangkat ini." delay={240}>
        <NotifySettings />
      </Section>

      <Section title="Ruang kerja" desc={workspaces.length ? 'Ketuk untuk membuka.' : undefined} delay={280}>
        {workspaces.length === 0 ? (
          <p className="text-sm text-ink/60">Belum ada ruang kerja.</p>
        ) : (
          <ul className="space-y-1.5">
            {workspaces.map((w, i) => (
              <li key={w.id} className="ps-row" style={{ animationDelay: `${360 + i * 60}ms` }}>
                <Link
                  href={`/dashboard/${w.id}`}
                  className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition duration-300 hover:bg-moss/10 hover:pl-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-moss/10 text-moss transition duration-300 group-hover:scale-110 group-hover:bg-moss group-hover:text-white">
                    {w.type === 'team' ? <FiUsers /> : <FiUser />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{w.name}</span>
                  <span className="rounded-full bg-moss/10 px-2.5 py-0.5 text-[11px] font-medium text-moss">{w.type === 'team' ? 'Tim' : 'Pribadi'}</span>
                  <FiArrowUpRight className="text-ink/30 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-moss" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Pintasan" desc="Bergerak lebih cepat tanpa menyentuh mouse." delay={360}>
        <ul className="space-y-3 text-sm">
          {[
            ['Buka palet perintah', ['Ctrl / ⌘', 'K']],
            ['Pencarian cepat', ['/']],
            ['Tutup palet', ['Esc']],
          ].map(([label, keys]) => (
            <li key={label as string} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-ink/75">
                <FiCommand className="text-moss" />
                {label}
              </span>
              <span className="flex items-center gap-1.5">
                {(keys as string[]).map((k) => (
                  <kbd key={k} className={kbd}>{k}</kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Sesi" delay={440}>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={stage === 'confirm' ? logout : () => setStage('confirm')}
            disabled={stage === 'leaving'}
            className={`relative inline-flex items-center gap-2 overflow-hidden rounded-xl border px-5 py-2.5 font-medium transition duration-300 active:scale-[0.97] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-500/25 ${
              stage === 'confirm' ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-500/40 text-rose-500 hover:border-rose-500 hover:bg-rose-500/10'
            }`}
          >
            <FiLogOut />
            {stage === 'leaving' ? 'Keluar…' : stage === 'confirm' ? 'Ya, keluar sekarang' : 'Keluar dari akun'}
            {stage === 'confirm' && <span key="drain" className="ps-drain absolute inset-x-0 bottom-0 h-0.5 bg-white/70" />}
          </button>

          {stage === 'confirm' && (
            <button onClick={() => setStage('idle')} className="ps-msg rounded-xl px-4 py-2.5 text-sm text-ink/60 transition hover:bg-moss/10 hover:text-moss">
              Batal
            </button>
          )}
        </div>
      </Section>
    </div>
  );
}