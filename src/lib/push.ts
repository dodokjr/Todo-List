import { createHash } from 'crypto';
import { nanoid } from 'nanoid';
import { db } from './db';
import { isOnline } from './presence';
// Web Push (VAPID): notifikasi sampai ke HP/PC walau TodoFlow sedang ditutup. Service worker (public/sw.js) sudah menangani event "push".
// Langganan disimpan sebagai baris di koleksi/tab "alerts" (kind='push', target=id pengguna, title=hash endpoint, message=JSON langganan),
// jadi tidak butuh tabel/kolom baru. Baris ini tidak pernah dikirim ke pengguna sebagai alert (disaring di /api/alerts dan dashboard developer).
// Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (buat dengan `npx web-push generate-vapid-keys`), VAPID_SUBJECT (opsional, mailto: atau https://).
export type PushMsg = { title: string; body: string; href?: string; tag?: string };
type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
const MAX_PER_USER = 5;

export const pushKeys = () => { const pub = process.env.VAPID_PUBLIC_KEY?.trim(); const priv = process.env.VAPID_PRIVATE_KEY?.trim(); return pub && priv ? { pub, priv } : null; };
export const pushEnabled = () => !!pushKeys();
const hashOf = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
const subsOf = async (uid: string) => (await db.listAlerts()).filter((a) => a.kind === 'push' && a.target === uid);

export function cleanSub(v: any): Sub | null {
  const endpoint = String(v?.endpoint || ''); const p256dh = String(v?.keys?.p256dh || ''); const auth = String(v?.keys?.auth || '');
  if (!/^https:\/\/[^\s]{10,600}$/.test(endpoint) || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint, keys: { p256dh, auth } };
}
export async function savePush(uid: string, sub: Sub) {
  const h = hashOf(sub.endpoint); const mine = await subsOf(uid);
  if (mine.some((a) => a.title === h)) return; // perangkat ini sudah terdaftar
  for (const old of mine.slice(MAX_PER_USER - 1)) await db.deleteAlert(old.id); // daftar terbaru dulu: buang yang terlama bila penuh
  await db.addAlert({ id: nanoid(), kind: 'push', title: h, message: JSON.stringify(sub), target: uid, daily: '', createdAt: new Date().toISOString(), expiresAt: '' });
}
export async function removePush(uid: string, endpoint: string) {
  const h = hashOf(endpoint); for (const a of (await subsOf(uid)).filter((x) => x.title === h)) await db.deleteAlert(a.id);
}
export const pushCount = async (uid: string) => (await subsOf(uid)).length;

// Kirim ke semua perangkat pengguna. Tidak pernah melempar error. Pengguna yang sedang online (koneksi SSE terbuka) dilewati
// karena sudah menerima notifikasi di aplikasi, kecuali force=true (mis. pengingat tenggat dari cron). Mengembalikan jumlah terkirim.
export async function sendPush(uid: string, msg: PushMsg, opts: { force?: boolean } = {}): Promise<number> {
  try {
    const k = pushKeys(); if (!k || !uid || (!opts.force && isOnline(uid))) return 0;
    const rows = await subsOf(uid); if (!rows.length) return 0;
    const mod: any = await import('web-push'); const wp = mod.default ?? mod;
    wp.setVapidDetails(process.env.VAPID_SUBJECT || process.env.APP_URL || 'mailto:admin@todoflow.local', k.pub, k.priv);
    const payload = JSON.stringify({ title: msg.title.slice(0, 80), body: msg.body.slice(0, 160), href: msg.href || '/dashboard/notifikasi', tag: msg.tag });
    let sent = 0;
    await Promise.all(rows.map(async (a) => {
      try { await wp.sendNotification(JSON.parse(a.message), payload, { TTL: 86400 }); sent++; }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.deleteAlert(a.id).catch(() => {}); } // langganan sudah tidak berlaku
    }));
    return sent;
  } catch (e) { console.error('[push]', e); return 0; }
}
