import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { onlineIds } from '@/lib/presence';
import { CHANGE_TYPES, formatChanges, type Change } from '@/lib/releases';
import type { Update } from '@/lib/types';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// Daftar semua catatan pembaruan (terbaru dulu)
async function _GET() {
  if (!(await isDev())) return err('Dilarang', 403);
  return NextResponse.json(await db.listUpdates());
}
// POST {version, title, items: [{type, text}]}
// Disimpan permanen (tampil di Notifikasi > Update untuk semua pengguna). Yang sedang online menerimanya langsung lewat SSE ("update+{json}");
// yang offline mendapat notifikasinya saat membuka aplikasi.
async function _POST(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({}));
  const version = String(b.version || '').trim().slice(0, 20); const title = String(b.title || '').trim().slice(0, 100);
  const items: Change[] = (Array.isArray(b.items) ? b.items : []).slice(0, 20)
    .map((x: any) => ({ type: CHANGE_TYPES.includes(x?.type) ? x.type : 'ubah', text: String(x?.text || '').trim().slice(0, 160) }))
    .filter((x: Change) => x.text);
  if (!version || !title) return err('Versi dan judul wajib diisi');
  if (!items.length) return err('Isi minimal satu hal yang diperbarui');
  const u: Update = { id: nanoid(), version, title, items: formatChanges(items), createdAt: new Date().toISOString() };
  await db.addUpdate(u);
  const ids = onlineIds(); for (const id of ids) emit('u:' + id, 'update+' + JSON.stringify(u));
  return NextResponse.json({ update: u, delivered: ids.length });
}
// DELETE {id}
async function _DELETE(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({})); if (!id) return err('ID update wajib');
  await db.deleteUpdate(String(id)); return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const DELETE = mon(_DELETE);
