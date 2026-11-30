'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FiHome, FiSearch, FiLogOut, FiUser, FiUsers, FiSettings, FiMoon, FiSun, FiGrid, FiMessageCircle, FiBell } from 'react-icons/fi';
import { toast } from '@/lib/toast';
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
export const LOGOUT_URL = '/api/auth/logout'; // endpoint POST untuk keluar
const wsHref = (id: string) => `/dashboard/${id}`;
/* ======================================= */

// Warna avatar (dipilih di halaman pengaturan, tersimpan di perangkat)
export const AVATARS = ['bg-moss', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500'];
export const AVATAR_KEY = 'avatar-color';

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

// 1..99, lebih dari itu jadi "99+"
const cap = (n: number) => (n > 99 ? '99+' : String(n));

function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {}
}

const CSS = `
@keyframes dock-in{from{opacity:0;transform:translateY(70px) scale(.94)}to{opacity:1;transform:none}}
.dock-in{animation:dock-in .9s .1s cubic-bezier(.2,.9,.25,1.1) both}

@keyframes dock-pop{from{opacity:0;transform:translateY(16px) scale(.6)}to{opacity:1;transform:none}}
.dock-pop{animation:dock-pop .6s cubic-bezier(.34,1.56,.64,1) both}

@keyframes icon-bounce{0%{transform:none}35%{transform:translateY(-8px) scale(1.2)}65%{transform:translateY(1px) scale(.94)}100%{transform:none}}
.icon-bounce{animation:icon-bounce .55s ease both}

@keyframes fab-ping{0%{transform:scale(1);opacity:.5}70%,100%{transform:scale(1.6);opacity:0}}
.fab-ping{animation:fab-ping 2.8s ease-out infinite}

@keyframes wobble{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg) scale(1.1)}60%{transform:rotate(10deg) scale(1.1)}}
.fab:hover .fab-icon{animation:wobble .6s ease-in-out}

@keyframes badge-pop{from{transform:scale(0)}to{transform:scale(1)}}
.badge-pop{animation:badge-pop .5s .9s cubic-bezier(.34,1.56,.64,1) both}

@keyframes badge-beat{0%,100%{box-shadow:0 0 0 0 rgb(244 63 94/.55)}60%{box-shadow:0 0 0 5px rgb(244 63 94/0)}}
.badge-beat{animation:badge-beat 2.2s ease-out infinite}

@keyframes menu-in{from{opacity:0;transform:translateY(12px) scale(.88)}to{opacity:1;transform:none}}
.menu-in{animation:menu-in .38s cubic-bezier(.34,1.56,.64,1) both}
@keyframes menu-row{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}
.menu-row{animation:menu-row .4s cubic-bezier(.2,.8,.2,1) both}

@media (prefers-reduced-motion:reduce){
  .dock-in,.dock-pop,.icon-bounce,.fab-ping,.badge-pop,.badge-beat,.menu-in,.menu-row,.fab:hover .fab-icon{animation:none!important}
}
`;

export default function BottomBar({ name, list, pending = 0, uid = '' }: { name: string; list: Ws[]; pending?: number; uid?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('all');
  const [hidden, setHidden] = useState(false); // tersembunyi karena scroll ke bawah
  const [typing, setTyping] = useState(false); // tersembunyi saat mengetik di HP (keyboard layar terbuka)
  const [av, setAv] = useState(0);
  const [menu, setMenu] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [chat, setChat] = useState(0); // pesan belum dibaca + permintaan teman masuk
  const notifUnread = useNotifs(uid).filter((n) => !n.read).length; // notifikasi belum dibaca (halaman Notifikasi)
  const away = hidden || typing;

  // Lencana Chat: ambil angka dari server dan perbarui saat ada kejadian real-time
  useEffect(() => {
    let off = false; let t: any;
    const pull = () => fetch('/api/chat/summary', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off && d) setChat(d.unread + d.requests); }).catch(() => {});
    const soon = () => { clearTimeout(t); t = setTimeout(pull, 300); };
    pull();
    const h = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      try {
        if (d.startsWith('dm+') || d.startsWith('contacts') || d.startsWith('dmx+') || d.startsWith('seen+')) soon(); // toast & suara ditangani NotifyCenter
      } catch {}
    };
    window.addEventListener(INBOX_EVENT, h);
    return () => { off = true; clearTimeout(t); window.removeEventListener(INBOX_EVENT, h); };
  }, [pathname]);

  const show = (s: Scope) => {
    setScope(s);
    setMenu(false);
    setOpen(true);
  };

  const logout = () => {
    setLeaving(true);
    fetch(LOGOUT_URL, { method: 'POST' }).then(() => toast.success('Kamu telah keluar.')).catch(() => toast.error('Gagal keluar. Coba lagi.')).finally(() => router.push('/login'));
  };

  // Menu akun: tutup saat klik di luar, tekan Esc, atau bar tersembunyi
  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false);
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('touchstart', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('touchstart', down);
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
        setOpen((o) => !o);
        return;
      }
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (e.key === '/' && !typing && !open) {
        e.preventDefault();
        show('all');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Sembunyi saat scroll ke bawah, muncul saat scroll ke atas
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > last + 8 && y > 120) setHidden(true);
      else if (y < last - 8) setHidden(false);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Di layar HP: sembunyi saat mengetik supaya tidak menumpuk di atas keyboard layar
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const isField = (t: EventTarget | null) => {
      const el = t as HTMLInputElement | null;
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
      return el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type);
    };
    const inn = (e: FocusEvent) => { if (mq.matches && isField(e.target)) setTyping(true); };
    const out = () => setTyping(false);
    document.addEventListener('focusin', inn);
    document.addEventListener('focusout', out);
    return () => {
      document.removeEventListener('focusin', inn);
      document.removeEventListener('focusout', out);
    };
  }, []);

  // Tutup palet saat pindah halaman
  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    if (away) setMenu(false);
  }, [away]);

  const items = useMemo<Cmd[]>(() => {
    const all: Cmd[] = [
      {
        id: 'nav-home',
        group: 'Navigasi',
        label: 'Beranda',
        sub: 'Ringkasan dashboard',
        icon: <FiHome />,
        keywords: 'home dashboard utama',
        run: () => router.push(HOME_HREF),
      },
      ...list.map<Cmd>((w) => ({
        id: `ws-${w.id}`,
        group: 'Ruang kerja',
        label: w.name,
        sub: w.type === 'team' ? 'Tim' : 'Pribadi',
        icon: w.type === 'team' ? <FiUsers /> : <FiUser />,
        keywords: `${w.type} workspace tim folder`,
        run: () => router.push(wsHref(w.id)),
      })),
      {
        id: 'nav-chat',
        group: 'Navigasi',
        label: 'Chat',
        sub: chat ? `${chat} pesan/permintaan baru` : 'Obrolan dengan teman, tambah teman lewat ID',
        icon: <FiMessageCircle />,
        keywords: 'chat pesan teman friend dm obrolan id',
        run: () => router.push(CHAT_HREF),
      },
      {
        id: 'nav-notif',
        group: 'Navigasi',
        label: 'Notifikasi',
        sub: notifUnread ? `${notifUnread} notifikasi belum dibaca` : 'Riwayat chat, teman, tenggat, dan update',
        icon: <FiBell />,
        keywords: 'notifikasi pemberitahuan alert lonceng update pesan',
        run: () => router.push(NOTIF_HREF),
      },
      {
        id: 'nav-apps',
        group: 'Navigasi',
        label: 'Aplikasi',
        sub: pending ? `${pending} permintaan gabung menunggu` : 'Semua fitur & jelajah grup',
        icon: <FiGrid />,
        keywords: 'aplikasi apps fitur menu jelajah permintaan persetujuan',
        run: () => router.push(APPS_HREF),
      },
      {
        id: 'theme',
        group: 'Tampilan',
        label: 'Ganti tema',
        sub: 'Terang / gelap',
        icon: <FiMoon />,
        keywords: 'dark light mode gelap terang',
        run: toggleTheme,
      },
      {
        id: 'settings',
        group: 'Akun',
        label: 'Pengaturan profil',
        sub: name,
        icon: <FiSettings />,
        keywords: 'profil profile akun nama pengaturan settings',
        run: () => router.push(SETTINGS_HREF),
      },
      {
        id: 'logout',
        group: 'Akun',
        label: 'Keluar',
        sub: `Masuk sebagai ${name}`,
        icon: <FiLogOut />,
        keywords: 'logout signout',
        run: () => {
          fetch(LOGOUT_URL, { method: 'POST' }).finally(() => router.push('/login'));
        },
      },
    ];
    const groups = SCOPE_GROUPS[scope];
    return groups ? all.filter((c) => groups.includes(c.group)) : all;
  }, [list, name, router, scope, pending, chat, notifUnread]);

  // Posisi pil aktif (5 kolom): 0 beranda, 1 chat, 2 tombol cari (tengah), 3 aplikasi, 4 akun
  const activeIdx = pathname === HOME_HREF ? 0 : pathname === CHAT_HREF ? 1 : pathname === APPS_HREF ? 3 : pathname === SETTINGS_HREF || pathname === NOTIF_HREF ? 4 : -1;
  const pillIdx = menu ? 4 : activeIdx;
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <nav
        aria-label="Navigasi utama"
        className={`fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] [@media(max-height:480px)]:pb-[max(0.375rem,env(safe-area-inset-bottom))] ${away ? 'pointer-events-none translate-y-[140%]' : ''}`}
      >
        <div className="dock-in relative w-full max-w-lg rounded-[1.75rem] border border-ink/10 bg-card/95 shadow-[0_16px_48px_-12px] shadow-black/40 backdrop-blur-xl supports-[backdrop-filter]:bg-card/80 md:max-w-xl">
          {/* garis cahaya tipis di tepi atas */}
          <span aria-hidden className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-moss/60 to-transparent" />

          <div className="relative grid grid-cols-5 items-end px-1.5 pb-1.5 pt-2 [@media(max-height:480px)]:pt-1.5">
            {/* pil yang meluncur ke menu aktif */}
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-1.5 top-2 rounded-2xl bg-gradient-to-b from-moss/25 to-moss/10 ring-1 ring-moss/25 transition-[left,opacity] duration-500 ease-[cubic-bezier(.34,1.4,.64,1)] [@media(max-height:480px)]:top-1.5"
              style={{
                width: 'calc((100% - 0.75rem) / 5)',
                left: `calc(0.375rem + ${Math.max(pillIdx, 0)} * (100% - 0.75rem) / 5)`,
                opacity: pillIdx < 0 ? 0 : 1,
              }}
            >
              <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-moss" />
            </span>

            <Item i={0} active={activeIdx === 0} label="Beranda" href={HOME_HREF}>
              <FiHome className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
            </Item>

            <Item i={1} active={activeIdx === 1} label="Chat" badge={chat} href={CHAT_HREF}>
              <FiMessageCircle className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
            </Item>

            {/* Tombol tengah: pencarian / palet perintah */}
            <div className="dock-pop flex flex-col items-center" style={{ animationDelay: '420ms' }}>
              <button
                onClick={() => show('all')}
                aria-label="Buka pencarian dan perintah"
                title="Cari (Ctrl K)"
                className="fab group relative -mt-8 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-moss to-moss text-white shadow-[0_10px_24px_-6px] shadow-moss/70 ring-4 ring-card transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_30px_-6px] hover:shadow-moss/80 active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-moss/40 sm:h-[3.75rem] sm:w-[3.75rem] [@media(max-height:480px)]:-mt-5 [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-11"
              >
                <span aria-hidden className="fab-ping pointer-events-none absolute inset-0 rounded-2xl border-2 border-moss" />
                <FiSearch size={22} className="fab-icon" />
              </button>
              <span className="mt-1 text-[10px] font-medium text-ink/60 sm:text-[11px]">Cari</span>
            </div>

            <Item i={3} active={activeIdx === 3} label="Aplikasi" badge={pending} href={APPS_HREF}>
              <FiGrid className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
            </Item>

            <div ref={menuRef} className="relative">
              {menu && (
                <div
                  role="menu"
                  aria-label="Menu akun"
                  className="menu-in absolute bottom-full right-0 z-10 mb-4 w-[min(15rem,calc(100vw-1.5rem))] origin-bottom-right rounded-2xl border border-ink/10 bg-card p-1.5 shadow-[0_20px_50px_-12px] shadow-black/50"
                >
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white ${AVATARS[av]}`}>{initial}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{name}</span>
                      <span className="block text-xs text-ink/55">Akun saya</span>
                    </span>
                  </div>

                  <div className="my-1 h-px bg-ink/10" />

                  <Link
                    role="menuitem"
                    href={NOTIF_HREF}
                    onClick={() => setMenu(false)}
                    style={{ animationDelay: '50ms' }}
                    className="menu-row group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors duration-200 hover:bg-moss/10 hover:text-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:py-2.5"
                  >
                    <FiBell className="transition-transform duration-300 group-hover:rotate-12" />
                    Notifikasi
                    {notifUnread > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold tabular-nums text-white">{cap(notifUnread)}</span>}
                  </Link>

                  <Link
                    role="menuitem"
                    href={SETTINGS_HREF}
                    onClick={() => setMenu(false)}
                    style={{ animationDelay: '70ms' }}
                    className="menu-row group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors duration-200 hover:bg-moss/10 hover:text-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:py-2.5"
                  >
                    <FiSettings className="transition-transform duration-500 group-hover:rotate-90" />
                    Pengaturan profil
                  </Link>

                  <button
                    role="menuitem"
                    onClick={toggleTheme}
                    style={{ animationDelay: '100ms' }}
                    className="menu-row group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition-colors duration-200 hover:bg-moss/10 hover:text-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 sm:py-2.5"
                  >
                    <span className="relative grid h-4 w-4 place-items-center">
                      <FiMoon className="absolute transition-all duration-500 dark:-rotate-90 dark:scale-0 dark:opacity-0" />
                      <FiSun className="absolute rotate-90 scale-0 opacity-0 transition-all duration-500 dark:rotate-0 dark:scale-100 dark:opacity-100" />
                    </span>
                    Ganti tema
                  </button>

                  <button
                    role="menuitem"
                    onClick={logout}
                    disabled={leaving}
                    style={{ animationDelay: '130ms' }}
                    className="menu-row group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-rose-500 transition-colors duration-200 hover:bg-rose-500/10 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 sm:py-2.5"
                  >
                    <FiLogOut className="transition-transform duration-300 group-hover:translate-x-0.5" />
                    {leaving ? 'Keluar…' : 'Keluar'}
                  </button>

                  <span aria-hidden className="absolute -bottom-1.5 right-9 h-3 w-3 rotate-45 border-b border-r border-ink/10 bg-card" />
                </div>
              )}

              <Item i={4} active={activeIdx === 4 || menu} label="Akun" badge={notifUnread} onClick={() => setMenu((m) => !m)}>
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ring-2 transition-all duration-300 ${AVATARS[av]} ${activeIdx === 4 || menu ? 'ring-moss/60' : 'ring-transparent group-hover:ring-moss/40'}`}
                >
                  {initial}
                </span>
              </Item>
            </div>
          </div>
        </div>
      </nav>

      <CommandPalette open={open} onClose={() => setOpen(false)} items={items} placeholder={PLACEHOLDER[scope]} />
    </>
  );
}

function Item({
  i,
  label,
  children,
  active,
  badge,
  href,
  onClick,
}: {
  i: number;
  label: string;
  children: ReactNode;
  active?: boolean;
  badge?: number;
  href?: string;
  onClick?: () => void;
}) {
  const cls = `dock-pop group relative flex min-h-[3rem] w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/60 sm:text-[11px] ${
    active ? 'font-semibold text-moss' : 'font-medium text-ink/60 hover:bg-moss/10 hover:text-moss'
  }`;
  const style = { animationDelay: `${250 + i * 70}ms` };

  const inner = (
    <>
      {/* key membuat animasi memantul diulang tiap kali menu menjadi aktif */}
      <span
        key={String(!!active)}
        className={`relative grid h-6 place-items-center transition-transform duration-300 group-hover:-translate-y-0.5 group-active:scale-90 ${active ? 'icon-bounce' : ''}`}
      >
        {children}
        {!!badge && (
          <span className="badge-pop badge-beat absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none tabular-nums text-white ring-2 ring-card">
            {cap(badge)}
          </span>
        )}
      </span>
      <span className="truncate">{label}</span>
    </>
  );

  return href ? (
    <Link href={href} className={cls} style={style} title={label} aria-current={active ? 'page' : undefined}>
      {inner}
    </Link>
  ) : (
    <button onClick={onClick} className={cls} style={style} title={label} aria-label={label}>
      {inner}
    </button>
  );
}