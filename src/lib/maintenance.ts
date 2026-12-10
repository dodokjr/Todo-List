import { nanoid } from 'nanoid';
import { db } from './db';
// Mode maintenance. Flag disimpan sebagai satu baris di koleksi/tab "alerts" (kind='maintenance', target='none'),
// jadi tidak butuh tabel baru dan tidak pernah dikirim ke pengguna sebagai alert.
//   baris ada  = maintenance AKTIF      title = perkiraan selesai (teks bebas)      message = pesan untuk pengguna
// Darurat (database mati): set env MAINTENANCE_MODE=1 (opsional MAINTENANCE_MESSAGE). Env selalu menang dan tidak membaca database.
export type Maint = { on: boolean; message: string; eta: string; since: string; forced?: boolean };
const OFF: Maint = { on: false, message: '', eta: '', since: '' };
const TTL = 30000; // cache per instance: hemat bacaan database karena middleware menanyakan status ini
const g = globalThis as any;

export const forcedByEnv = () => process.env.MAINTENANCE_MODE === '1';

export async function getMaint(fresh = false): Promise<Maint> {
  if (forcedByEnv()) return { on: true, message: process.env.MAINTENANCE_MESSAGE || '', eta: '', since: '', forced: true };
  const c = g.__mt as { v: Maint; t: number } | undefined;
  if (!fresh && c && Date.now() - c.t < TTL) return c.v;
  try {
    const row = (await db.listAlerts()).find((a) => a.kind === 'maintenance');
    const v: Maint = row ? { on: true, message: row.message, eta: row.title, since: row.createdAt } : OFF;
    g.__mt = { v, t: Date.now() };
    return v;
  } catch {
    return c?.v ?? OFF; // database bermasalah: jangan mengunci pengguna karena salah baca
  }
}

export async function setMaint(on: boolean, message = '', eta = ''): Promise<Maint> {
  for (const a of (await db.listAlerts()).filter((x) => x.kind === 'maintenance')) await db.deleteAlert(a.id);
  let v: Maint = OFF;
  if (on) {
    const since = new Date().toISOString();
    await db.addAlert({ id: 'maint-' + nanoid(8), kind: 'maintenance', title: eta.trim().slice(0, 60), message: message.trim().slice(0, 300), target: 'none', daily: '', createdAt: since, expiresAt: '' });
    v = { on: true, message: message.trim().slice(0, 300), eta: eta.trim().slice(0, 60), since };
  }
  g.__mt = { v, t: Date.now() };
  return v;
}
