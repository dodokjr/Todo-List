'use client';
import { preview } from '@/lib/stickers';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import { everyVisible } from '@/lib/visible';
import { notifyDesktop, playSound, unlockSound, getPrefs, allows, registerSW } from '@/lib/sound';
import { INBOX_EVENT } from './PresenceBeacon';
import { NOTIFS_EVENT, addNotif, markGroupRead, unreadMessages } from '@/lib/notifs';
import { parseChanges, type UpdateRow } from '@/lib/releases';

// Pusat notifikasi: alert hijau + suara + notifikasi sistem + riwayat (halaman Notifikasi) + angka "(1)" di judul tab untuk
//  - chat pribadi (dm+), chat grup (gchat+), permintaan/penerimaan teman (contacts+)
//  - tugas yang diberikan/diselesaikan (task+) dan permintaan gabung grup (group+)
// Tiap kategori bisa dimatikan di Pengaturan > Notifikasi (riwayat tetap tercatat) dan ada mode Jangan ganggu (tanpa suara & notifikasi sistem).
//  - tenggat tugas (terlambat / hari ini / besok), dicek saat dibuka lalu tiap 10 menit selama tab terlihat
// Dipasang di root layout (lewat GlobalRealtime), jadi alert muncul di dashboard maupun halaman website lain selama sudah login.
// Tidak membunyikan apa pun untuk pesan yang sedang kamu lihat percakapannya (hanya nada lembut).
const SEEN = 'tf-dl-seen';
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const readSeen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}'); } catch { return {}; } };
const writeSeen = (o: Record<string, number>) => {
  try { const cut = Date.now() - 3 * 864e5; for (const k of Object.keys(o)) if (o[k] < cut) delete o[k]; localStorage.setItem(SEEN, JSON.stringify(o)); } catch {}
};
type Due = { id: string; title: string; due: string; wid: string; ws: string };
const LEVEL = { over: 'Tenggat terlewat', today: 'Tenggat hari ini', tomorrow: 'Tenggat besok' } as const;

// Pembaruan aplikasi dari developer: dicatat ke riwayat, alert, suara, dan notifikasi sistem
const NOTIFIED = (uid: string) => `tf-upd-notified:${uid}`;
function announceUpdates(uid: string, list: UpdateRow[]) {
  if (!list.length) return;
  for (const u of list) addNotif(uid, { id: 'up:' + u.id, kind: 'release', title: `Update v${u.version.replace(/^v/i, '')}: ${u.title}`, body: parseChanges(u.items).slice(0, 3).map((c) => `• ${c.text}`).join('\n'), href: '/dashboard/notifikasi?tab=update', group: 'release' });
  const f = list[0];
  if (list.length === 1) toast.info(f.title, `Update baru · v${f.version.replace(/^v/i, '')}`); else toast.info(`${list.length} pembaruan baru. Buka Notifikasi > Update untuk melihat apa saja yang diperbarui.`, 'Update baru');
  playSound('request'); notifyDesktop('Update TodoFlow', f.title, 'update', '/dashboard/notifikasi?tab=update');
  try { localStorage.setItem(NOTIFIED(uid), String(Math.max(Number(localStorage.getItem(NOTIFIED(uid)) || 0), ...list.map((u) => Date.parse(u.createdAt) || 0)))); } catch {}
}

export default function NotifyCenter({ uid }: { uid: string }) {
  const router = useRouter();

  // Service worker untuk notifikasi sistem (wajib di Chrome Android); klik notifikasi membuka halaman tujuan di tab yang sudah ada
  useEffect(() => {
    registerSW();
    if (!('serviceWorker' in navigator)) return;
    const h = (e: MessageEvent) => { if (e.data?.type === 'tf-nav' && typeof e.data.href === 'string' && e.data.href.startsWith('/')) router.push(e.data.href); };
    navigator.serviceWorker.addEventListener('message', h);
    return () => navigator.serviceWorker.removeEventListener('message', h);
  }, [router]);

  // Judul tab: "(1) Judul" = ada 1 pesan masuk yang belum dibaca. Tetap tampil sampai percakapannya dibuka/dibaca,
  // dan dipasang ulang otomatis saat Next.js mengganti judul ketika pindah halaman.
  useEffect(() => {
    const apply = () => {
      const n = unreadMessages(uid); const base = document.title.replace(/^\(\d+\)\s/, ''); const want = n ? `(${n}) ${base}` : base;
      if (document.title !== want) document.title = want;
    };
    // Percakapan yang sedang dibuka dan terlihat dianggap sudah dibaca
    const readActive = () => {
      if (!document.hidden) { const c = document.body.dataset.chat, g = document.body.dataset.gchat; if (c) markGroupRead(uid, 'dm:' + c); if (g) markGroupRead(uid, 'g:' + g); }
      apply();
    };
    const unlock = () => { unlockSound(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    window.addEventListener(NOTIFS_EVENT, apply); window.addEventListener('storage', apply);
    document.addEventListener('visibilitychange', readActive); window.addEventListener('focus', readActive);
    const mo = new MutationObserver(apply); const t = document.querySelector('title'); if (t) mo.observe(t, { childList: true, characterData: true, subtree: true });
    const bo = new MutationObserver(readActive); bo.observe(document.body, { attributes: true, attributeFilter: ['data-chat', 'data-gchat'] });
    readActive();
    return () => {
      window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock);
      window.removeEventListener(NOTIFS_EVENT, apply); window.removeEventListener('storage', apply);
      document.removeEventListener('visibilitychange', readActive); window.removeEventListener('focus', readActive);
      mo.disconnect(); bo.disconnect(); document.title = document.title.replace(/^\(\d+\)\s/, '');
    };
  }, [uid]);

  // Chat & permintaan teman dari koneksi SSE pribadi
  useEffect(() => {
    const h = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      try {
        if (d.startsWith('update+')) { announceUpdates(uid, [JSON.parse(d.slice(7))]); }
        else if (d.startsWith('dm+')) {
          const m = JSON.parse(d.slice(3)); if (m.from === uid) return;
          if (!document.hidden && document.body.dataset.chat === m.contactId) { playSound('soft'); return; } // percakapan sedang dibuka
          const text = preview(String(m.text)).slice(0, 120);
          const href = `/dashboard/chat?c=${m.contactId}&t=${Date.now()}`;
          addNotif(uid, { id: 'dm:' + m.id, kind: 'chat', title: m.name, body: text, href: `/dashboard/chat?c=${m.contactId}`, group: 'dm:' + m.contactId });
          if (!allows('chat')) return; // kategori dimatikan: hanya tercatat di riwayat
          toast.chat({ sender: m.name, message: text, title: 'Pesan pribadi', href, group: 'dm:' + m.contactId, key: m.id });
          playSound('chat'); notifyDesktop(`Pesan baru dari ${m.name}`, text, 'dm:' + m.contactId, `/dashboard/chat?c=${m.contactId}`);
        } else if (d.startsWith('gchat+')) {
          const m = JSON.parse(d.slice(6)); if (m.userId === uid) return;
          if (!m.mention && !document.hidden && document.body.dataset.gchat === m.wid) { playSound('soft'); return; } // chat grup ini sedang dibuka
          const text = (m.mention ? '@ ' : '') + preview(String(m.text)).slice(0, 120); // m.mention: kamu di-@mention di pesan ini
          addNotif(uid, { id: 'g:' + m.id, kind: 'group', title: m.mention ? `${m.name} menyebutmu · ${m.wsName}` : `${m.name} · ${m.wsName}`, body: text, href: `/dashboard/${m.wid}?view=chat`, group: 'g:' + m.wid });
          if (!allows('group')) return;
          toast.chat({ sender: m.name, message: text, title: `Chat grup · ${m.wsName}`, href: `/dashboard/${m.wid}?view=chat`, group: 'g:' + m.wid, key: m.id });
          playSound('chat'); notifyDesktop(`${m.wsName} · ${m.name}`, text, 'g:' + m.wid, `/dashboard/${m.wid}?view=chat`);
        } else if (d.startsWith('contacts+')) {
          const c = JSON.parse(d.slice(9));
          if (c.kind === 'request') { addNotif(uid, { kind: 'friend', title: 'Permintaan teman', body: `${c.name} ingin berteman denganmu.`, href: '/dashboard/chat' }); if (!allows('friend')) return; toast.info(`${c.name} ingin berteman denganmu.`, 'Permintaan teman'); playSound('request'); notifyDesktop('Permintaan teman', `${c.name} ingin berteman denganmu.`, 'friend', '/dashboard/chat'); }
          else if (c.kind === 'accepted' && c.name) { addNotif(uid, { kind: 'friend', title: 'Teman baru', body: `${c.name} menerima permintaan temanmu.`, href: '/dashboard/chat' }); if (!allows('friend')) return; toast.success(`${c.name} menerima permintaan temanmu.`); playSound('soft'); }
        } else if (d.startsWith('task+')) {
          // Tugas diberikan kepadamu / tugas yang kamu buat diselesaikan orang lain
          const n = JSON.parse(d.slice(5)); const href = `/dashboard/${n.wid}`; const assigned = n.kind === 'assigned';
          const mention = n.kind === 'mention';
          const title = assigned ? 'Tugas baru untukmu' : mention ? 'Kamu disebut' : 'Tugas selesai'; const body = `${n.by} ${assigned ? 'menugaskan' : mention ? 'menyebutmu di' : 'menyelesaikan'} “${String(n.title).slice(0, 80)}” · ${n.wsName}`;
          addNotif(uid, { id: `tk:${n.kind}:${n.tid}:${n.at}`, kind: 'task', title, body, href, group: 'task:' + n.wid });
          if (!allows('task')) return;
          toast.chat({ sender: n.by, message: `“${String(n.title).slice(0, 80)}”`, title: `${title} · ${n.wsName}`, href, group: 'task:' + n.wid, key: `tk:${n.tid}:${n.at}` });
          playSound(assigned || mention ? 'request' : 'soft'); notifyDesktop(title, body, 'task:' + n.wid, href);
        } else if (d.startsWith('group+')) {
          // Permintaan gabung grup privat (untuk admin) dan hasil keputusan admin (untuk pemohon)
          const n = JSON.parse(d.slice(6)); const href = `/dashboard/${n.wid}`;
          const title = n.kind === 'join-request' ? 'Permintaan bergabung' : n.kind === 'approved' ? 'Permintaan disetujui' : 'Permintaan ditolak';
          const body = n.kind === 'join-request' ? `${n.name} ingin bergabung ke ${n.wsName}.` : n.kind === 'approved' ? `Kamu sekarang anggota ${n.wsName}.` : `Permintaanmu ke ${n.wsName} tidak disetujui.`;
          addNotif(uid, { id: `gp:${n.kind}:${n.wid}:${n.at}`, kind: 'task', title, body, href: n.kind === 'rejected' ? '/dashboard' : href });
          if (n.kind === 'approved') router.refresh(); // daftar grup di sidebar langsung memuat grup baru
          if (!allows('task')) return;
          (n.kind === 'rejected' ? toast.warning : n.kind === 'approved' ? toast.success : toast.info)(body, title);
          playSound(n.kind === 'join-request' ? 'request' : 'soft'); notifyDesktop(title, body, 'group:' + n.wid, n.kind === 'rejected' ? '/dashboard' : href);
        }
      } catch {}
    };
    window.addEventListener(INBOX_EVENT, h);
    return () => window.removeEventListener(INBOX_EVENT, h);
  }, [uid, router]);

  // Pembaruan yang terbit saat kamu offline: dicek saat dibuka, lalu tiap 30 menit selama tab terlihat
  useEffect(() => {
    let off = false;
    const run = async () => {
      try {
        const r = await fetch('/api/updates', { cache: 'no-store' }); if (!r.ok || off) return;
        const l: UpdateRow[] = await r.json(); if (!Array.isArray(l) || !l.length) return;
        let seen = 0; try { seen = Number(localStorage.getItem(NOTIFIED(uid)) || 0); } catch {}
        if (!seen) seen = Date.now() - 3 * 864e5; // pengguna baru hanya diberi tahu update 3 hari terakhir
        const fresh = l.filter((u) => Date.parse(u.createdAt) > seen);
        if (fresh.length && !off) announceUpdates(uid, fresh);
      } catch {}
    };
    const first = setTimeout(run, 3500); const stop = everyVisible(run, 30 * 60 * 1000);
    return () => { off = true; clearTimeout(first); stop(); };
  }, [uid]);

  // Pengingat tenggat
  useEffect(() => {
    let off = false;
    const check = async () => {
      if (!getPrefs().deadline) return;
      const now = new Date(); const today = ymd(now); const tmr = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
      let list: Due[] = [];
      try { const r = await fetch(`/api/deadlines?to=${tmr}`, { cache: 'no-store' }); if (!r.ok) return; list = await r.json(); } catch { return; }
      if (off || !Array.isArray(list)) return;
      const seen = readSeen(); const fresh: { t: Due; lv: keyof typeof LEVEL }[] = [];
      for (const t of list) {
        const lv: keyof typeof LEVEL = t.due < today ? 'over' : t.due === today ? 'today' : 'tomorrow';
        const key = `${t.id}:${lv}:${today}`; if (seen[key]) continue; seen[key] = Date.now(); fresh.push({ t, lv });
      }
      if (!fresh.length) return; writeSeen(seen);
      for (const { t, lv } of fresh) addNotif(uid, { id: `dl:${t.id}:${lv}:${today}`, kind: 'deadline', title: LEVEL[lv], body: `${t.title} · ${t.ws}`, href: `/dashboard/${t.wid}` });
      const worst = fresh.some((f) => f.lv === 'over') ? 'over' : fresh.some((f) => f.lv === 'today') ? 'today' : 'tomorrow';
      if (fresh.length <= 3) fresh.forEach(({ t, lv }) => (lv === 'over' ? toast.error : toast.warning)(`“${t.title}” · ${t.ws}`, LEVEL[lv]));
      else (worst === 'over' ? toast.error : toast.warning)(`${fresh.length} tugas perlu perhatian, mulai dari “${fresh[0].t.title}”.`, 'Pengingat tenggat');
      playSound('deadline');
      notifyDesktop(fresh.length === 1 ? LEVEL[fresh[0].lv] : 'Pengingat tenggat', fresh.length === 1 ? fresh[0].t.title : `${fresh.length} tugas perlu perhatian`, 'deadline', `/dashboard/${fresh[0].t.wid}`);
    };
    const first = setTimeout(check, 2500);
    const stop = everyVisible(check, 10 * 60 * 1000);
    return () => { off = true; clearTimeout(first); stop(); };
  }, [uid]);

  return null;
}
