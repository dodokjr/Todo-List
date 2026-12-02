import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { onlineIds } from '@/lib/presence';
import type { Alert } from '@/lib/types';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const KINDS = ['birthday', 'sleep', 'info'];
// POST {kind, title, message, target: 'all' | userId, daily: '' | 'HH:MM'}
// Alert sekali kirim berlaku 24 jam (pengguna offline tetap melihatnya saat membuka aplikasi); alert harian berlaku sampai dihapus.
// Yang sedang online menerimanya langsung lewat koneksi SSE.
async function _POST(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({}));
  const title = String(b.title || '').trim().slice(0, 80); const message = String(b.message || '').trim().slice(0, 500);
  const kind = KINDS.includes(b.kind) ? b.kind : 'info'; const target = b.target && b.target !== 'all' ? String(b.target) : 'all';
  const daily = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.daily || '')) ? String(b.daily) : '';
  if (!title || !message) return err('Judul dan pesan wajib diisi');
  if (target !== 'all' && !(await db.userById(target))) return err('Pengguna tujuan tidak ditemukan', 404);
  const now = Date.now();
  const a: Alert = { id: nanoid(), kind, title, message, target, daily, createdAt: new Date(now).toISOString(), expiresAt: daily ? '' : new Date(now + 864e5).toISOString() };
  await db.addAlert(a);
  const ids = target === 'all' ? onlineIds() : onlineIds().filter((x) => x === target);
  for (const id of ids) emit('u:' + id, 'alert+' + JSON.stringify(a));
  return NextResponse.json({ alert: a, delivered: ids.length });
}
// DELETE {id}
async function _DELETE(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({}));
  if (!id) return err('ID alert wajib');
  await db.deleteAlert(String(id)); return NextResponse.json({ ok: 1 });
}
export const POST = mon(_POST);
export const DELETE = mon(_DELETE);
