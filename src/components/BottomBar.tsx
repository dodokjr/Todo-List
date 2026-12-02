'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FiHome, FiSearch, FiLogOut, FiUser, FiUsers, FiSettings, FiMoon, FiSun, FiGrid, FiMessageCircle, FiBell, FiCheckSquare, FiTrendingUp } from 'react-icons/fi';
import { toast } from '@/lib/toast';
import { toggleTheme } from '@/lib/theme';
import CommandPalette, { type Cmd } from './CommandPalette';
import { INBOX_EVENT } from './PresenceBeacon';
import { useNotifs } from '@/lib/notifs';

type Ws = { id: string; name: string; type: string };
type Scope = 'all' | 'workspace' | 'account';

/* ====== SESUAIKAN DENGAN PROYEKMU ====== */
export const HOME_HREF = '/dashboard';
export const APPS_HREF = '/dashboard/aplikasi';
export const SETTINGS_HREF = '/dashboard/pengaturan';
export const CHAT_HREF = '/dashboard/chat';
export const NOTIF_HREF = '/dashboard/notifikasi';
const wsHref = (id: string) => `/dashboard/${id}`;
/* ======================================= */

// Warna avatar (dipilih di halaman pengaturan, tersimpan di perangkat)
import { LOGOUT_URL, AVATARS, AVATAR_KEY } from '@/lib/ui';
export { LOGOUT_URL, AVATARS, AVATAR_KEY };

const SCOPE_GROUPS: Record<Scope, string[] | null> = {
  all: null,
  workspace: ['Ruang kerja'],
  account: ['Akun', 'Tampilan'],
};

const PLACEHOLDER: Record<Scope, string> = {
  all: 'Ketik perintah atau cari…',
  workspace: 'Cari ruang kerja…',
  account: 'Pengaturan akun…',
};

// Kolom pada bar: 0 Beranda, 1 Chat, 2 Cari (tanpa penanda), 3 Aplikasi, 4 Akun
const COLS = 5;

// 1..99, lebih dari itu jadi "99+"
const cap = (n: number) => (n > 99 ? '99+' : String(n));

// Cocok persis atau sub-halaman
const within = (path: string, base: string) => path === base || path.startsWith(base + '/');


function isTextField(t: EventTarget | null) {
  const el = t as HTMLInputElement | null;
  if (!el || !el.tagName) return false;
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
  return el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type);
}

export default function BottomBar({ name, list, pending = 0, uid = '' }: { name: string; list: Ws[]; pending?: number; uid?: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('all');
  const [hidden, setHidden] = useState(false); // tersembunyi karena scroll ke bawah
  const [typing, setTyping] = useState(false); // tersembunyi saat keyboard layar terbuka
  const [av, setAv] = useState(0);
  const [menu, setMenu] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [chat, setChat] = useState(0); // pesan belum dibaca + permintaan teman masuk
  const navRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pullRef = useRef<() => void>(() => {});
  const notifUnread = useNotifs(uid).filter((n) => !n.read).length;
  const away = (hidden || typing) && !menu;

  // Saat bar tersembunyi, jangan biarkan fokus keyboard / pembaca layar masuk ke dalamnya
  useEffect(() => {
    navRef.current?.toggleAttribute('inert', away);
  }, [away]);

  // Lencana Chat: ambil angka dari server, perbarui saat ada kejadian real-time atau tab kembali aktif
  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;

    const pull = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      fetch('/api/chat/summary', { cache: 'no-store', signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!off && d) { setChat((d.unread || 0) + (d.requests || 0)); window.dispatchEvent(new CustomEvent('tf-dm-unread', { detail: d.unread || 0 })); } })
        .catch(() => {});
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(pull, 300); };
    pullRef.current = pull;
    pull();

    const onInbox = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      // toast & suara ditangani NotifyCenter
      if (d.startsWith('dm+') || d.startsWith('contacts') || d.startsWith('dmx+') || d.startsWith('seen+')) soon();
    };
    const onVisible = () => { if (document.visibilityState === 'visible') soon(); };

    window.addEventListener(INBOX_EVENT, onInbox);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      off = true;
      clearTimeout(timer);
      ctrl?.abort();
      window.removeEventListener(INBOX_EVENT, onInbox);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Segarkan lencana setiap pindah halaman, dan tutup palet/menu
  useEffect(() => {
    pullRef.current();
    setOpen(false);
    setMenu(false);
  }, [pathname]);

  const show = useCallback((s: Scope) => {
    setScope(s);
    setMenu(false);
    setOpen(true);
  }, []);

  const logout = useCallback(() => {
    setLeaving(true);
    fetch(LOGOUT_URL, { method: 'POST' })
      .then((r) => (r.ok ? toast.success('Kamu telah keluar.') : toast.error('Gagal keluar. Coba lagi.')))
      .catch(() => toast.error('Gagal keluar. Coba lagi.'))
      .finally(() => router.push('/login'));
  }, [router]);

  // Menu akun: tutup saat klik di luar atau Esc; panah atas/bawah memindah fokus
  useEffect(() => {
    if (!menu) return;
    const root = menuRef.current;
    const entries = () => Array.from(root?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
    entries()[0]?.focus({ preventScroll: true });

    const down = (e: PointerEvent) => {
      if (root && !root.contains(e.target as Node)) setMenu(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false);
        root?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const els = entries();
        if (!els.length) return;
        e.preventDefault();
        const i = els.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
        els[next].focus();
      }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [menu]);

  // Warna avatar dari pengaturan
  useEffect(() => {
    const read = () => {
      try {
        const v = Number(localStorage.getItem(AVATAR_KEY));
        setAv(v >= 0 && v < AVATARS.length ? v : 0);
      } catch {}
    };
    read();
    window.addEventListener(AVATAR_KEY, read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener(AVATAR_KEY, read);
      window.removeEventListener('storage', read);
    };
  }, []);

  // Pintasan keyboard: Ctrl/Cmd+K, atau "/" di luar kolom input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setScope('all');
        setMenu(false);
        setOpen((o) => !o);
        return;
      }
      if (e.key === '/' && !open && !isTextField(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        show('all');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, show]);

  // Sembunyi saat scroll ke bawah, muncul saat scroll ke atas atau sampai dasar halaman
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = Math.max(window.scrollY, 0);
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      if (atBottom || y < last - 8) setHidden(false);
      else if (y > last + 8 && y > 120) setHidden(true);
      last = y;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Di layar HP: sembunyi saat mengetik / keyboard layar terbuka agar tidak menumpuk di atasnya
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const vv = window.visualViewport;
    let t: ReturnType<typeof setTimeout> | undefined;

    const inn = (e: FocusEvent) => {
      if (mq.matches && isTextField(e.target)) { clearTimeout(t); setTyping(true); }
    };
    // jeda singkat agar tidak berkedip saat fokus pindah antar kolom
    const out = () => { clearTimeout(t); t = setTimeout(() => setTyping(false), 120); };
    // cadangan: keyboard layar memperkecil visual viewport
    const resize = () => {
      if (!vv || !mq.matches) return;
      if (window.innerHeight - vv.height > 150 && isTextField(document.activeElement)) setTyping(true);
    };

    document.addEventListener('focusin', inn);
    document.addEventListener('focusout', out);
    vv?.addEventListener('resize', resize);
    return () => {
      clearTimeout(t);
      document.removeEventListener('focusin', inn);
      document.removeEventListener('focusout', out);
      vv?.removeEventListener('resize', resize);
    };
  }, []);

  // Pencarian tugas di semua folder (judul / label) untuk palet perintah
  const searchTasks = useCallback(async (q: string): Promise<Cmd[]> => {
    try {
      const r = await fetch('/api/search?q=' + encodeURIComponent(q));
      if (!r.ok) return [];
      const d: { id: string; title: string; status: string; due: string; wid: string; ws: string }[] = await r.json();
      return d.map((t) => {
        const due = t.due ? ` · tenggat ${t.due.slice(8, 10)}/${t.due.slice(5, 7)}` : '';
        const done = t.status === 'done' ? ' · selesai' : '';
        return {
          id: `task-${t.id}`,
          group: 'Tugas',
          label: t.title,
          sub: `${t.ws}${due}${done}`,
          icon: <FiCheckSquare />,
          run: () => router.push(`/dashboard/${t.wid}?find=${encodeURIComponent(t.title)}`),
        };
      });
    } catch {
      return [];
    }
  }, [router]);

  const items = useMemo<Cmd[]>(() => {
    const all: Cmd[] = [
      { id: 'nav-home', group: 'Navigasi', label: 'Beranda', sub: 'Ringkasan dashboard', icon: <FiHome />, keywords: 'home dashboard utama', run: () => router.push(HOME_HREF) },
      { id: 'nav-studio', group: 'Navigasi', label: 'Productivity Studio', sub: 'AI Planner, target, habit, beban kerja, dan kalender', icon: <FiTrendingUp />, keywords: 'studio produktivitas goals habit ai planner target', run: () => router.push('/dashboard/productivity') },
      { id: 'nav-today', group: 'Navigasi', label: 'Hari Ini', sub: 'Tugas semua folder, streak, dan saran AI', icon: <FiSun />, keywords: 'hari ini today tugas saya streak agenda fokus ai', run: () => router.push('/dashboard/hari-ini') },
      { id: 'nav-ai', group: 'Navigasi', label: 'Chat AI', sub: 'Tanya Gemini soal tugasmu', icon: <FiMessageCircle />, keywords: 'ai gemini asisten chat tanya bot', run: () => router.push('/dashboard/chat/ai') },
      ...list.map<Cmd>((w) => ({
        id: `ws-${w.id}`,
        group: 'Ruang kerja',
        label: w.name,
        sub: w.type === 'team' ? 'Tim' : 'Pribadi',
        icon: w.type === 'team' ? <FiUsers /> : <FiUser />,
        keywords: `${w.type} workspace tim folder`,
        run: () => router.push(wsHref(w.id)),
      })),
      { id: 'nav-chat', group: 'Navigasi', label: 'Chat', sub: chat ? `${chat} pesan/permintaan baru` : 'Obrolan dengan teman, tambah teman lewat ID', icon: <FiMessageCircle />, keywords: 'chat pesan teman friend dm obrolan id', run: () => router.push(CHAT_HREF) },
      { id: 'nav-notif', group: 'Navigasi', label: 'Notifikasi', sub: notifUnread ? `${notifUnread} notifikasi belum dibaca` : 'Riwayat chat, teman, tenggat, dan update', icon: <FiBell />, keywords: 'notifikasi pemberitahuan alert lonceng update pesan', run: () => router.push(NOTIF_HREF) },
      { id: 'nav-apps', group: 'Navigasi', label: 'Aplikasi', sub: pending ? `${pending} permintaan gabung menunggu` : 'Semua fitur & jelajah grup', icon: <FiGrid />, keywords: 'aplikasi apps fitur menu jelajah permintaan persetujuan', run: () => router.push(APPS_HREF) },
      { id: 'theme', group: 'Tampilan', label: 'Ganti tema', sub: 'Terang / gelap', icon: <FiMoon />, keywords: 'dark light mode gelap terang', run: toggleTheme },
      { id: 'settings', group: 'Akun', label: 'Pengaturan profil', sub: name, icon: <FiSettings />, keywords: 'profil profile akun nama pengaturan settings', run: () => router.push(SETTINGS_HREF) },
      { id: 'logout', group: 'Akun', label: 'Keluar', sub: `Masuk sebagai ${name}`, icon: <FiLogOut />, keywords: 'logout signout', run: logout },
    ];
    const groups = SCOPE_GROUPS[scope];
    return groups ? all.filter((c) => groups.includes(c.group)) : all;
  }, [list, name, router, scope, pending, chat, notifUnread, logout]);

  const activeIdx = within(pathname, CHAT_HREF)
    ? 1
    : pathname === HOME_HREF
      ? 0
      : within(pathname, APPS_HREF)
        ? 3
        : within(pathname, SETTINGS_HREF) || within(pathname, NOTIF_HREF)
          ? 4
          : -1;
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const ind = menu ? 4 : activeIdx; // kolom penanda aktif (kolom 2 = tombol cari, tanpa penanda)

  const row =
    'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-ink/5 focus-visible:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50';
  const tile = 'grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink/5 text-ink/70';

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Navigasi utama"
        aria-hidden={away || undefined}
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] will-change-transform motion-reduce:transition-none sm:px-4 ${away ? 'translate-y-[140%] opacity-0' : 'translate-y-0 opacity-100'}`}
      >
        <div className="pointer-events-auto relative grid h-16 w-full max-w-md grid-cols-5 items-center rounded-[2rem] border border-ink/10 bg-card/90 p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl supports-[backdrop-filter]:bg-card/75 md:max-w-lg">
          {/* Penanda aktif: satu elemen yang bergeser. Lebarnya tepat satu kolom, jadi cukup translateX(kolom × 100%) */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/5)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(${Math.max(ind, 0) * 100}%)`, opacity: ind < 0 ? 0 : 1 }}
          >
            <span className="absolute inset-x-0.5 inset-y-0 rounded-[1.4rem] bg-moss/12 ring-1 ring-inset ring-moss/15" />
          </span>

          <Item active={activeIdx === 0} label="Beranda" href={HOME_HREF}><FiHome size={20} /></Item>
          <Item active={activeIdx === 1} label="Chat" badge={chat} href={CHAT_HREF}><FiMessageCircle size={20} /></Item>

          <div className="grid h-full place-items-center">
            <button
              onClick={() => show('all')}
              title="Cari (Ctrl K)"
              aria-label="Cari (Ctrl K)"
              className="grid h-[3.25rem] w-[3.25rem] -translate-y-3.5 place-items-center rounded-full bg-gradient-to-br from-moss to-teal-600 text-white shadow-lg shadow-moss/30 ring-4 ring-paper transition duration-200 hover:brightness-110 active:scale-90 focus-visible:outline-none focus-visible:ring-moss/50 motion-reduce:transition-none"
            >
              <FiSearch size={21} />
            </button>
          </div>

          <Item active={activeIdx === 3} label="Aplikasi" badge={pending} href={APPS_HREF}><FiGrid size={20} /></Item>

          <div ref={menuRef} className="relative h-full">
            {menu && (
              <div
                role="menu"
                aria-label="Menu akun"
                className="a-rise absolute bottom-full right-0 z-10 mb-4 w-[min(16rem,calc(100vw-1.5rem))] origin-bottom-right rounded-3xl border border-ink/10 bg-card/95 p-1.5 shadow-2xl shadow-black/20 backdrop-blur-xl"
              >
                <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-moss/10 to-transparent px-2.5 py-2.5">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold text-white shadow-sm ${AVATARS[av]}`}>{initial}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{name}</span>
                    <span className="block text-[11px] text-ink/50">Akunmu</span>
                  </span>
                </div>
                <div className="my-1 h-px bg-ink/10" />
                <Link role="menuitem" href={NOTIF_HREF} onClick={() => setMenu(false)} className={row}>
                  <span className={tile}><FiBell size={16} /></span>Notifikasi
                  {notifUnread > 0 && (
                    <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold tabular-nums text-white">{cap(notifUnread)}</span>
                  )}
                </Link>
                <Link role="menuitem" href={SETTINGS_HREF} onClick={() => setMenu(false)} className={row}>
                  <span className={tile}><FiSettings size={16} /></span>Pengaturan profil
                </Link>
                <button role="menuitem" onClick={toggleTheme} className={row}>
                  <span className={`${tile} relative`}>
                    <FiMoon size={16} className="absolute dark:hidden" />
                    <FiSun size={16} className="absolute hidden dark:block" />
                  </span>
                  Ganti tema
                </button>
                <button role="menuitem" onClick={logout} disabled={leaving} className={`${row} text-rose-500 hover:bg-rose-500/10 focus-visible:bg-rose-500/10 disabled:opacity-60`}>
                  <span className={`${tile} bg-rose-500/10 text-rose-500`}><FiLogOut size={16} /></span>
                  {leaving ? 'Keluar…' : 'Keluar'}
                </button>
              </div>
            )}

            <Item
              active={activeIdx === 4 || menu}
              label="Akun"
              badge={notifUnread}
              popup
              expanded={menu}
              onClick={() => setMenu((m) => !m)}
            >
              <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ${AVATARS[av]}`}>{initial}</span>
            </Item>
          </div>
        </div>
      </nav>

      <CommandPalette open={open} onClose={() => setOpen(false)} items={items} placeholder={PLACEHOLDER[scope]} remote={searchTasks} />
    </>
  );
}

type ItemProps = {
  label: string;
  children: ReactNode;
  active?: boolean;
  badge?: number;
  href?: string;
  onClick?: () => void;
  popup?: boolean;
  expanded?: boolean;
};

const Item = memo(function Item({ label, children, active, badge, href, onClick, popup, expanded }: ItemProps) {
  const cls = `relative z-[1] flex h-full w-full flex-col items-center justify-center gap-1 rounded-[1.4rem] transition duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 motion-reduce:transition-none ${active ? 'text-moss' : 'text-ink/55 hover:text-ink'}`;
  const inner = (
    <>
      <span className={`relative grid h-6 place-items-center transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${active ? '-translate-y-px scale-110' : ''}`}>
        {children}
        {!!badge && (
          <span
            key={badge}
            aria-label={`${badge} baru`}
            className="a-pop absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none tabular-nums text-white ring-2 ring-card"
          >
            {cap(badge)}
          </span>
        )}
      </span>
      <span className={`text-[10px] leading-none sm:text-[11px] ${active ? 'font-semibold' : 'font-medium'}`}>{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cls} title={label} aria-label={label} aria-current={active ? 'page' : undefined}>
      {inner}
    </Link>
  ) : (
    <button
      onClick={onClick}
      className={cls}
      title={label}
      aria-label={label}
      aria-haspopup={popup ? 'menu' : undefined}
      aria-expanded={popup ? !!expanded : undefined}
    >
      {inner}
    </button>
  );
});