import { db } from './db';
import { emit } from './bus';
// Status online dibuat dari koneksi SSE /api/presence yang terbuka (1 koneksi per tab).
// Disimpan di memori proses (seperti lib/bus.ts). Untuk banyak instance server, pindahkan ke Redis.
const g = globalThis as any;
const conns: Map<string, number> = g.__pc || (g.__pc = new Map()); // uid -> jumlah koneksi aktif
const last: Map<string, number> = g.__pl || (g.__pl = new Map()); // uid -> ms aktivitas terakhir
const saved: Map<string, number> = g.__pw || (g.__pw = new Map()); // uid -> ms terakhir ditulis ke database
const grace: Map<string, any> = g.__pg || (g.__pg = new Map()); // uid -> timer jeda offline
const GRACE = 8000; // jeda agar refresh halaman tidak membuat status berkedip offline
const PERSIST = 5 * 60 * 1000; // tulis lastSeen ke database paling sering tiap 5 menit selama online

export const onlineIds = () => [...conns.keys()]; // id pengguna yang sedang terhubung
export const isOnline = (uid: string) => (conns.get(uid) || 0) > 0 || grace.has(uid);

// Terakhir online: sekarang bila online, selain itu yang terbaru antara memori dan database
export function lastSeenOf(uid: string, stored?: string): string {
  if (isOnline(uid)) return new Date().toISOString();
  const m = last.get(uid) || 0; const d = stored ? Date.parse(stored) || 0 : 0;
  const t = Math.max(m, d); return t ? new Date(t).toISOString() : '';
}

// Beri tahu semua grup tim dan semua teman chat agar status online mereka dimuat ulang
async function announce(uid: string) {
  try { for (const w of await db.listWorkspaces(uid)) if (w.type === 'team') emit(w.id, 'presence'); } catch {}
  try { for (const c of await db.contactsOf(uid)) if (c.status === 'accepted') emit('u:' + (c.userA === uid ? c.userB : c.userA), 'pres'); } catch {}
}
async function persist(uid: string, t: number) {
  saved.set(uid, t);
  try { await db.updateUser(uid, { lastSeen: new Date(t).toISOString() }); return true; } catch { return false; }
}

export function connect(uid: string) {
  const was = isOnline(uid);
  const t = grace.get(uid); if (t) { clearTimeout(t); grace.delete(uid); }
  conns.set(uid, (conns.get(uid) || 0) + 1); last.set(uid, Date.now());
  if (!was) announce(uid);
}
export function disconnect(uid: string) {
  const n = (conns.get(uid) || 0) - 1;
  if (n > 0) { conns.set(uid, n); return; }
  conns.delete(uid); last.set(uid, Date.now());
  grace.set(uid, setTimeout(() => {
    grace.delete(uid);
    // Setelah lastSeen tersimpan di database, hapus jejaknya dari memori (pengguna offline tidak perlu menempati Map selamanya)
    persist(uid, last.get(uid) || Date.now()).then((ok) => { if (ok && !conns.has(uid)) { last.delete(uid); saved.delete(uid); } });
    announce(uid);
  }, GRACE));
}
// Dipanggil tiap heartbeat: perbarui waktu aktif dan simpan berkala ke database
export function touch(uid: string) {
  const now = Date.now(); last.set(uid, now);
  if (now - (saved.get(uid) || 0) > PERSIST) persist(uid, now);
}
