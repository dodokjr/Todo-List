import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { purgeUser } from '@/lib/purge';
export const dynamic = 'force-dynamic';
// DELETE {id}: hapus pengguna beserta folder pribadi, keanggotaan, permintaan, teman & chat pribadinya
async function _DELETE(req: Request) {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const { id } = await req.json().catch(() => ({}));
  if (!id || !(await db.userById(String(id)))) return NextResponse.json({ error: 'Pengguna tidak ditemukan' }, { status: 404 });
  await purgeUser(String(id)); return NextResponse.json({ ok: 1 });
}
export const DELETE = mon(_DELETE);
