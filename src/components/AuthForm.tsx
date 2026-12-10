'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/toast';
import {
  FiArrowLeft, FiArrowRight, FiCheck, FiCheckCircle, FiAlertCircle, FiEye, FiEyeOff,
  FiKey, FiLock, FiMail, FiUser, FiGrid, FiUsers, FiClock,
} from 'react-icons/fi';
import Logo from './Logo';
import NotRobot from './NotRobot';
import ThemeToggle from './ThemeToggle';

type Field = 'name' | 'email' | 'password' | 'token';

const C: Record<string, { t: string; sub: string; api: string; f: Field[]; btn: string }> = {
  login: { t: 'Masuk', sub: 'Lanjutkan ke papan kerjamu.', api: 'login', f: ['email', 'password'], btn: 'Masuk' },
  register: { t: 'Buat akun', sub: 'Gratis, cukup beberapa detik.', api: 'register', f: ['name', 'email', 'password'], btn: 'Daftar' },
  'forgot-password': { t: 'Lupa password', sub: 'Masukkan email, kami kirim kode OTP untuk reset.', api: 'forgot', f: ['email'], btn: 'Kirim kode OTP' },
  'reset-password': { t: 'Reset password', sub: 'Isi kode OTP dari email dan password barumu.', api: 'reset', f: ['email', 'token', 'password'], btn: 'Simpan password baru' },
};

const L: Record<Field, { label: string; type: string; icon: React.ElementType; auto: string }> = {
  name: { label: 'Nama', type: 'text', icon: FiUser, auto: 'name' },
  email: { label: 'Email', type: 'email', icon: FiMail, auto: 'email' },
  password: { label: 'Password', type: 'password', icon: FiLock, auto: 'new-password' },
  token: { label: 'Kode OTP (6 digit)', type: 'text', icon: FiKey, auto: 'one-time-code' },
};

const FEATURES = [
  { icon: FiGrid, text: 'Papan, timeline, dan kalender' },
  { icon: FiUsers, text: 'Tim real-time dengan role admin' },
  { icon: FiClock, text: 'Timer dan checklist di setiap tugas' },
];

const PREVIEW = ['Susun jadwal minggu ini', 'Review desain dengan tim', 'Kirim laporan ke klien'];

const STRENGTH = [
  { text: 'Minimal 8 karakter, ada huruf dan angka', bar: 'bg-rose-500' },
  { text: 'Lemah', bar: 'bg-rose-500' },
  { text: 'Cukup', bar: 'bg-amber-500' },
  { text: 'Bagus', bar: 'bg-moss' },
  { text: 'Kuat', bar: 'bg-moss' },
];

function strength(p: string) {
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return 0;
  return 1 + [p.length >= 12, /[a-z]/.test(p) && /[A-Z]/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const delay = (i: number) => ({ animationDelay: `${i * 70}ms` });

export default function AuthForm({ mode, token, email, next, from }: { mode: string; token?: string; email?: string; next?: string; from?: string }) {
  const c = C[mode];
  const nq = next ? `?next=${encodeURIComponent(next)}` : ''; // tautan silang masuk/daftar tetap membawa tujuan
  const r = useRouter();
  const [v, setV] = useState<Record<string, string>>({ token: token || '', email: email || '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [wait, setWait] = useState(0); // jeda kirim ulang OTP (detik)
  const form = useRef<HTMLFormElement>(null);
  // Kunci sementara dari server (terlalu banyak email tidak terdaftar). Disimpan juga di perangkat supaya tetap terkunci setelah halaman dimuat ulang.
  const [lockUntil, setLockUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [captcha, setCaptcha] = useState('');
  const [round, setRound] = useState(0); // ganti nilai = captcha di-reset

  // fokus otomatis ke kolom pertama yang masih kosong
  const first = c.f.find((f) => !(f === 'email' ? email : f === 'token' ? token : ''));
  const score = strength(v.password || '');

  useEffect(() => {
    try { const u = Number(localStorage.getItem('tf-lock')); if (u > Date.now()) setLockUntil(u); } catch {}
  }, []);
  useEffect(() => {
    if (!lockUntil) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const t = Date.now(); setNow(t);
      if (t >= lockUntil) { setLockUntil(0); try { localStorage.removeItem('tf-lock'); } catch {} }
    }, 1000);
    return () => clearInterval(id);
  }, [lockUntil]);
  const lockLeft = lockUntil > now ? Math.ceil((lockUntil - now) / 1000) : 0;
  const clock = `${Math.floor(lockLeft / 60)}:${String(lockLeft % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  function fail(text: string) {
    setBusy(false);
    setErr(text);
    toast.error(text);
    if (!reducedMotion()) {
      form.current?.animate(
        [0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 420, easing: 'ease-out' },
      );
    }
  }

  function resetCaptcha() {
    setCaptcha('');
    setRound((n) => n + 1);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lockLeft) return fail(`Browser ini dikunci sementara. Coba lagi dalam ${clock}.`);
    if (!captcha) return fail('Isi 5 karakter kode captcha dulu.');
    setBusy(true); setErr(''); setMsg('');
    let res: Response;
    let d: { error?: string; dev?: string; exists?: boolean; lockedUntil?: number };
    try {
      res = await fetch('/api/auth/' + c.api, { method: 'POST', headers: { 'x-captcha': captcha }, body: JSON.stringify(v) });
      d = await res.json();
    } catch {
      resetCaptcha();
      return fail('Tidak bisa terhubung ke server. Coba lagi.');
    }
    if (!res.ok || c.api === 'forgot') resetCaptcha(); // captcha hanya sekali pakai
    if (!res.ok) {
      if (d.lockedUntil) { setLockUntil(d.lockedUntil); try { localStorage.setItem('tf-lock', String(d.lockedUntil)); } catch {} }
      return fail(d.error || 'Terjadi kesalahan. Coba lagi.');
    }

    // Lupa password dengan email yang belum terdaftar: tidak ada OTP, arahkan ke halaman daftar dengan email terisi
    if (c.api === 'forgot' && d.exists === false) {
      toast.warning('Email belum terdaftar. Silakan daftar dulu.');
      const q = new URLSearchParams({ email: v.email || '', from: 'forgot' });
      if (next) q.set('next', next);
      return r.replace(`/register?${q}`); // tombol tetap terkunci sampai halaman pindah
    }
    toast.success(c.api === 'forgot' ? 'Kode OTP terkirim. Cek email kamu.' : c.api === 'reset' ? 'Kata sandi diperbarui. Silakan masuk.' : c.api === 'register' ? 'Akun berhasil dibuat. Selamat datang!' : 'Berhasil masuk.');
    if (c.api === 'forgot') {
      setBusy(false); setWait(30);
      return setMsg('Kode OTP sudah dikirim ke email kamu. Berlaku 10 menit.');
    }
    setOk(true); // tombol tetap terkunci sampai halaman pindah
    // next: tujuan setelah masuk (hanya jalur internal, mis. /join/ABCD1234 dari tautan undangan)
    const back = next && /^\/(?!\/)[\w\-./%?=&]*$/.test(next) ? next : '/dashboard';
    // replace: tombol Kembali tidak membawa pengguna ke halaman masuk lagi
    r.replace(d.dev ? '/developer' : c.api === 'reset' ? '/login' : back); r.refresh();
  }

  const hi = mode === 'register' ? 'Mulai rapikan harimu' : mode === 'login' ? 'Selamat datang kembali' : 'Tenang, kita pulihkan akunmu';
  const isAuth = mode === 'login' || mode === 'register';
  const resetHref = `/reset-password${v.email ? '?email=' + encodeURIComponent(v.email) : ''}`;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes auth-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
          @keyframes auth-drift { 50% { transform: translate(-40px, 50px) scale(1.15); } }
          @keyframes auth-float { 50% { transform: translateY(-8px); } }
          @keyframes auth-pop { from { opacity: 0; transform: scale(.4); } 70% { transform: scale(1.15); } to { opacity: 1; transform: none; } }
          .auth-in { animation: auth-in .55s cubic-bezier(.2,.7,.2,1) both; }
          .auth-drift { animation: auth-drift 14s ease-in-out infinite; }
          .auth-float { animation: auth-float 6s ease-in-out infinite; }
          .auth-pop { animation: auth-pop .35s ease-out both; }
        }
      `}</style>

      <BrandPanel />

      {/* Panel kanan */}
      <section className="relative grid place-items-center overflow-hidden px-5 pb-10 pt-24 sm:px-6">
        <div className="auth-drift pointer-events-none absolute -right-32 top-1/4 h-80 w-80 rounded-full bg-moss/10 blur-3xl" />
        <div className="absolute left-4 right-4 top-4 flex items-center justify-between sm:left-6 sm:right-6">
          <Link href="/" className="group flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-ink/70 transition hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss">
            <FiArrowLeft className="transition group-hover:-translate-x-0.5" />Beranda
          </Link>
          <ThemeToggle />
        </div>

        <form
          ref={form}
          onSubmit={submit}
          className="relative w-full max-w-md space-y-5 rounded-3xl border border-ink/10 bg-ink/[0.03] p-7 shadow-xl shadow-moss/5 backdrop-blur sm:p-9"
        >
          <div className="lg:hidden"><Logo /></div>

          {isAuth && (
            <nav className="auth-in grid grid-cols-2 gap-1 rounded-xl bg-ink/5 p-1 text-center text-sm font-medium">
              {(['login', 'register'] as const).map((m) => (
                <Link
                  key={m}
                  href={`/${m}${nq}`}
                  aria-current={mode === m ? 'page' : undefined}
                  className={`rounded-lg py-2 transition ${mode === m ? 'bg-moss text-white shadow-md shadow-moss/25' : 'text-ink/60 hover:bg-ink/5 hover:text-ink'}`}
                >
                  {C[m].btn}
                </Link>
              ))}
            </nav>
          )}

          <div className="auth-in space-y-1.5" style={delay(1)}>
            <p className="inline-flex items-center gap-2 rounded-full bg-moss/10 px-3 py-1 text-sm text-moss">
              <span className="h-1.5 w-1.5 rounded-full bg-moss motion-safe:animate-pulse" />{hi}
            </p>
            <h1 className="font-display text-4xl font-semibold tracking-tight">{c.t}</h1>
            <p className="text-sm text-ink/60">{c.sub}</p>
          </div>

          {mode === 'register' && from === 'forgot' && (
            <p role="status" className="auth-in flex items-start gap-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-600">
              <FiAlertCircle className="mt-0.5 shrink-0" />Email itu belum terdaftar, jadi tidak ada kode OTP yang dikirim. Buat akun baru di bawah ini.
            </p>
          )}

          <div className="space-y-3">
            {c.f.map((f, i) => {
              const { label, type, icon: Icon, auto } = L[f];
              const isPw = f === 'password';
              const newPw = isPw && mode !== 'login';
              return (
                <div key={f} className="auth-in" style={delay(i + 2)}>
                  <div className="group relative">
                    <Icon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 transition group-focus-within:scale-110 group-focus-within:text-moss" size={18} />
                    <input
                      id={`auth-${f}`}
                      name={f}
                      className={`peer w-full rounded-xl border border-ink/10 bg-ink/5 pb-2 pl-11 pt-6 text-[15px] outline-none transition hover:border-ink/20 focus:border-moss focus:bg-transparent focus:ring-4 focus:ring-moss/15 ${isPw ? 'pr-12' : 'pr-4'}`}
                      required
                      autoFocus={f === first}
                      placeholder=" "
                      type={isPw && show ? 'text' : type}
                      value={v[f] || ''}
                      minLength={newPw ? 8 : undefined}
                      autoComplete={isPw && mode === 'login' ? 'current-password' : auto}
                      autoCapitalize={f === 'name' ? 'words' : 'none'}
                      inputMode={f === 'token' ? 'numeric' : undefined}
                      maxLength={f === 'token' ? 6 : undefined}
                      pattern={f === 'token' ? '\\d{6}' : undefined}
                      spellCheck={false}
                      onChange={(e) => {
                        setV({ ...v, [f]: f === 'token' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value });
                        setErr('');
                      }}
                      onKeyUp={isPw ? (e) => setCaps(e.getModifierState('CapsLock')) : undefined}
                      onBlur={isPw ? () => setCaps(false) : undefined}
                    />
                    <label
                      htmlFor={`auth-${f}`}
                      className="pointer-events-none absolute left-11 top-2 text-xs text-ink/50 transition-all peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-[15px] peer-focus:!top-2 peer-focus:!translate-y-0 peer-focus:!text-xs peer-focus:text-moss"
                    >
                      {label}
                    </label>
                    {isPw && (
                      <button
                        type="button"
                        onClick={() => setShow(!show)}
                        aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink/50 transition hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss"
                      >
                        <span key={String(show)} className="auth-pop">{show ? <FiEyeOff size={18} /> : <FiEye size={18} />}</span>
                      </button>
                    )}
                  </div>

                  {isPw && caps && <p className="auth-in mt-1.5 text-xs text-amber-500">Caps Lock aktif</p>}

                  {newPw && !!v.password && (
                    <div className="auth-in mt-2">
                      <div className="flex gap-1.5" aria-hidden>
                        {[1, 2, 3, 4].map((n) => (
                          <span key={n} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${n <= Math.max(score, 1) ? STRENGTH[score].bar : 'bg-ink/10'}`} />
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-ink/60" aria-live="polite">{STRENGTH[score].text}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {mode === 'login' && (
            <div className="!mt-2 text-right text-sm">
              <Link href="/forgot-password" className="text-ink/60 transition hover:text-moss">Lupa password?</Link>
            </div>
          )}

          <div className="auth-in" style={delay(c.f.length + 2)}>
            <NotRobot key={`${mode}-${round}`} onChange={setCaptcha} />
          </div>

          {err && (
            <p role="alert" className="auth-in flex items-start gap-2 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">
              <FiAlertCircle className="mt-0.5 shrink-0" />{err}
            </p>
          )}
          {msg && (
            <div role="status" className="auth-in space-y-2 rounded-xl bg-moss/10 px-3.5 py-2.5 text-sm text-moss">
              <p className="flex items-start gap-2 break-all"><FiCheckCircle className="auth-pop mt-0.5 shrink-0" />{msg}</p>
              <Link href={resetHref} className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline">
                Masukkan kode OTP <FiArrowRight />
              </Link>
            </div>
          )}

          <button
            disabled={busy || wait > 0 || lockLeft > 0}
            style={delay(c.f.length + 3)}
            className="auth-in group flex w-full items-center justify-center gap-2 rounded-xl bg-moss px-4 py-3.5 font-medium text-white shadow-lg shadow-moss/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {ok ? (
              <><FiCheck className="auth-pop" size={18} strokeWidth={3} />Berhasil</>
            ) : busy ? (
              <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Memproses...</>
            ) : lockLeft > 0 ? (
              `Terkunci, coba lagi dalam ${clock}`
            ) : wait > 0 ? (
              `Kirim ulang dalam ${wait} dtk`
            ) : (
              <>{c.btn}<FiArrowRight className="transition group-hover:translate-x-1" /></>
            )}
          </button>

          {!isAuth && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink/10 pt-5 text-sm text-ink/70 [&_a]:transition [&_a:hover]:text-ink">
              <Link href="/login">Kembali ke masuk</Link>
              {mode === 'forgot-password' && <Link href={resetHref}>Sudah punya kode OTP?</Link>}
            </div>
          )}
        </form>
      </section>
    </main>
  );
}

/* Panel kiri. Dipisah agar animasinya tidak ikut me-render ulang form. */
function BrandPanel() {
  const [done, setDone] = useState(2);

  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => setDone((n) => (n + 1) % (PREVIEW.length + 1)), 1800);
    return () => clearInterval(id);
  }, []);

  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-moss p-12 text-white lg:flex xl:p-16">
      <div className="auth-drift pointer-events-none absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-white/10 blur-3xl" />
      <div className="auth-drift pointer-events-none absolute -bottom-40 -left-24 h-[30rem] w-[30rem] rounded-full bg-accent/30 blur-3xl" style={{ animationDelay: '-7s' }} />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage: 'linear-gradient(to bottom, black, transparent 80%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 80%)',
        }}
      />

      <div className="relative"><Logo light /></div>

      <div className="relative max-w-lg space-y-10">
        <h2 className="auth-in font-display text-5xl font-semibold leading-[1.1] tracking-tight xl:text-6xl">
          Kerjakan lebih banyak, dengan lebih tenang.
        </h2>

        {/* Pratinjau tugas (dekoratif) */}
        <div aria-hidden className="auth-float">
          <div className="rounded-3xl border border-white/20 bg-white/10 p-5 shadow-2xl shadow-black/10 backdrop-blur-md">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-medium">Hari ini</p>
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs tabular-nums">{done}/{PREVIEW.length} selesai</span>
            </div>
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white transition-all duration-700" style={{ width: `${(done / PREVIEW.length) * 100}%` }} />
            </div>
            <ul className="space-y-2.5">
              {PREVIEW.map((t, i) => (
                <li key={t} className="flex items-center gap-3 text-sm">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${i < done ? 'border-white bg-white text-moss' : 'border-white/50'}`}>
                    {i < done && <FiCheck className="auth-pop" size={12} strokeWidth={3} />}
                  </span>
                  <span className={`transition-colors duration-300 ${i < done ? 'text-white/60 line-through' : ''}`}>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul className="space-y-3.5 text-white/90">
          {FEATURES.map(({ icon: Icon, text }, i) => (
            <li key={text} className="auth-in group flex items-center gap-3.5" style={delay(i + 3)}>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20 transition group-hover:scale-110 group-hover:bg-white/25"><Icon size={16} /></span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-sm text-white/60">Gratis untuk dipakai sendiri atau bersama tim.</p>
    </aside>
  );
}