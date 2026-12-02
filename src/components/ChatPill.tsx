'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { FiMessageCircle, FiX } from 'react-icons/fi';
import { useNotifs, markGroupRead } from '@/lib/notifs';
import { allows } from '@/lib/sound';

// Penanda "pesan belum dibaca" yang menempel di SEMUA halaman (landing, panduan, dashboard, chat, dll) selama sudah login.
// Alert hijau (toast) hilang sendiri setelah beberapa detik; penanda ini tetap ada sampai percakapannya dibuka.
// Menggabungkan chat grup + chat pribadi. Angka chat pribadi dari server dipinjam dari BottomBar (tanpa query tambahan). Klik = buka percakapan terbaru yang belum dibaca.
export default function ChatPill({ uid }: { uid: string }) {
  const router = useRouter(); const pathname = usePathname();
  const list = useNotifs(uid);
  const [srv, setSrv] = useState(0); // chat pribadi belum dibaca menurut server (terakhir diketahui)
  const [closed, setClosed] = useState(''); // kunci keadaan saat penanda ditutup; muncul lagi bila ada pesan baru
  // Angka chat pribadi dari server dipinjam dari BottomBar (event 'tf-dm-unread'), jadi TIDAK ada pembacaan database tambahan.
  useEffect(() => {
    const h = (e: Event) => setSrv(Number((e as CustomEvent).detail) || 0);
    window.addEventListener('tf-dm-unread', h); return () => window.removeEventListener('tf-dm-unread', h);
  }, []);

  // Kategori yang dimatikan di Pengaturan > Notifikasi tidak ikut ditampilkan
  const unread = list.filter((n) => !n.read && ((n.kind === 'chat' && allows('chat')) || (n.kind === 'group' && allows('group'))));
  const localDm = unread.filter((n) => n.kind === 'chat').length; const grp = unread.length - localDm;
  const dm = allows('chat') ? Math.max(localDm, srv) : 0; const total = dm + grp;
  const latest = unread[0]; const convos = new Set(unread.map((n) => n.group || n.id)).size;
  const key = `${total}:${latest?.at || 0}`;
  if (total === 0 || closed === key) return null;

  const single = latest && convos === 1 && total === unread.length;
  const title = single ? latest.title : `${total} pesan belum dibaca`;
  const sub = single ? latest.body : convos > 1 ? `dari ${convos} percakapan` : 'Ketuk untuk membuka chat';
  const href = latest?.href || '/dashboard/chat';
  const open = () => { if (latest?.group) markGroupRead(uid, latest.group); setClosed(''); router.push(href); };

  return (
    <div className={`pointer-events-none fixed left-0 z-40 flex px-3 ${pathname.startsWith('/dashboard') ? 'bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))]' : 'bottom-[max(1rem,env(safe-area-inset-bottom,0px))]'} pl-[max(0.75rem,env(safe-area-inset-left,0px))]`}>
      <div key={key} className="a-rise pointer-events-auto flex max-w-[min(20rem,calc(100vw-1.5rem))] items-center gap-1 rounded-2xl border border-moss/40 bg-card/95 py-1.5 pl-1.5 pr-1 shadow-[0_12px_32px_-10px] shadow-black/40 backdrop-blur-xl">
        <button onClick={open} aria-label={`${title}. ${sub}`} className="flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition hover:bg-ink/5 active:scale-[0.98]">
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-moss/15 text-moss"><FiMessageCircle size={18} /><span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">{total > 9 ? '9+' : total}</span></span>
          <span className="min-w-0"><span className="block truncate text-sm font-medium">{title}</span><span className="block truncate text-xs text-ink/55">{sub}</span></span>
        </button>
        <button onClick={() => setClosed(key)} aria-label="Sembunyikan penanda pesan" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink/40 transition hover:bg-ink/10 hover:text-ink"><FiX size={14} /></button>
      </div>
    </div>
  );
}
