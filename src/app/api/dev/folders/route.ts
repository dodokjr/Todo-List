import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { snapshot } from '@/lib/devstats';
import { unusedReasons } from '@/lib/folders';
export const dynamic = 'force-dynamic';
// DELETE {ids: string[], days: number}: hapus folder. Server menilai ulang dan hanya menghapus yang memang tidak terpakai
// (folder pribadi milik pengguna aktif dan folder yang sudah aktif lagi dilewati).
async function _DELETE(req: Request) {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(b.ids) ? b.ids.map(String).slice(0, 500) : []; const days = Math.max(0, Math.min(3650, Number(b.days) || 60));
  if (!ids.length) return NextResponse.json({ error: 'Pilih folder dulu' }, { status: 400 });
  const { folders } = await snapshot(); const byId = new Map(folders.map((f) => [f.id, f]));
  let deleted = 0, skipped = 0;
  for (const id of ids) {
    const f = byId.get(id);
    if (!f || !unusedReasons(f, days).length) { skipped++; continue; }
    await db.deleteWorkspace(id); emit(id, 'ws'); deleted++;
  }
  return NextResponse.json({ deleted, skipped });
}
export const DELETE = mon(_DELETE);
