'use client';
import { useEffect, useState } from 'react';
// Riwayat notifikasi (chat, grup, teman, tenggat, update). Disimpan di perangkat (localStorage) per pengguna,
// maksimal 100 terbaru. Yang tercatat: notifikasi yang masuk selama aplikasi terbuka.
export type NotifKind = 'chat' | 'group' | 'friend' | 'task' | 'deadline' | 'update' | 'release'; // task = tugas & keanggotaan grup; release = catatan pembaruan aplikasi
export type Notif = { id: string; kind: NotifKind; title: string; body: string; href?: string; at: number; read: boolean; group?: string };
export type NewNotif = Omit<Notif, 'id' | 'at' | 'read'> & { id?: string };
export const NOTIFS_EVENT = 'tf-notifs';
const key = (uid: string) => `tf-notifs:${uid}`;
const MAX = 100;

const load = (uid: string): Notif[] => { try { const a = JSON.parse(localStorage.getItem(key(uid)) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const save = (uid: string, l: Notif[]) => {
  try { localStorage.setItem(key(uid), JSON.stringify(l.slice(0, MAX))); } catch {}
  window.dispatchEvent(new Event(NOTIFS_EVENT));
};
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const listNotifs = load;
export function addNotif(uid: string, n: NewNotif) {
  const l = load(uid); const id = n.id || rid();
  if (l.some((x) => x.id === id)) return; // pesan yang sama (mis. diterima dua tab) hanya dicatat sekali
  l.unshift({ ...n, id, at: Date.now(), read: false }); save(uid, l);
}
export function markRead(uid: string, id: string) {
  const l = load(uid); const x = l.find((n) => n.id === id); if (x && !x.read) { x.read = true; save(uid, l); }
}
// Tandai semua notifikasi dari satu percakapan (mis. "dm:<contactId>" atau "g:<workspaceId>") sebagai terbaca
export function markGroupRead(uid: string, group: string) {
  const l = load(uid); let ch = false; for (const x of l) if (x.group === group && !x.read) { x.read = true; ch = true; } if (ch) save(uid, l);
}
export function markAllRead(uid: string) { const l = load(uid); if (l.some((n) => !n.read)) { l.forEach((n) => (n.read = true)); save(uid, l); } }
export function removeNotif(uid: string, id: string) { save(uid, load(uid).filter((n) => n.id !== id)); }
export function clearNotifs(uid: string) { save(uid, []); }
export const unreadMessages = (uid: string) => load(uid).filter((n) => !n.read && (n.kind === 'chat' || n.kind === 'group')).length;

// Daftar notifikasi yang ikut berubah saat ada yang masuk/dibaca (juga dari tab lain)
export function useNotifs(uid: string) {
  const [list, setList] = useState<Notif[]>([]);
  useEffect(() => {
    const sync = () => setList(load(uid));
    sync();
    window.addEventListener(NOTIFS_EVENT, sync); window.addEventListener('storage', sync);
    return () => { window.removeEventListener(NOTIFS_EVENT, sync); window.removeEventListener('storage', sync); };
  }, [uid]);
  return list;
}
