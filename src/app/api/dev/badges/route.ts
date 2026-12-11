import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { PRESETS, clearMark, customMark, setMark } from '@/lib/badges';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// POST {userId, type: preset | 'custom' | 'none', emoji?, label?}
async function _POST(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({})); const id = String(b.userId || '');
  if (!id || !(await db.userById(id))) return err('Pengguna tidak ditemukan', 404);
  if (b.type === 'none') { await clearMark(id); return NextResponse.json({ ok: 1 }); }
  const m = b.type === 'custom' ? customMark(b.emoji, b.label) : Object.hasOwn(PRESETS, b.type) ? PRESETS[b.type as string] : null;
  if (!m) return err('Isi satu emoji dan nama tanda.');
  await setMark(id, m); return NextResponse.json({ ok: 1 });
}
export const POST = mon(_POST);
