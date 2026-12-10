import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { newCode } from '@/lib/ws';
import { parseSettings } from '@/lib/wsettings';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
async function admin(id: string) { const u = await getUid(); return u && (await db.memberRole(id, u)) === 'admin' ? u : null; }
async function _PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await admin(params.id))) return err('Hanya admin', 403);
  const b = await req.json().catch(() => ({})); const p: Record<string, string> = {};
  if (b.name !== undefined) { if (!String(b.name).trim()) return err('Nama wajib diisi'); p.name = String(b.name).trim().slice(0, 60); }
  if (b.description !== undefined) p.description = String(b.description).trim().slice(0, 140);
  if (b.visibility !== undefined) { if (!['public', 'private'].includes(b.visibility)) return err('Visibilitas tidak valid'); p.visibility = b.visibility; }
  if (b.regenCode) p.code = newCode();
  if (b.settings !== undefined) p.settings = JSON.stringify(parseSettings(b.settings));
  if (p.visibility === 'public' || p.code) {
    if ((await db.workspaceById(params.id))?.type !== 'team') return err('Folder pribadi tidak bisa dibagikan');
  }
  if (!Object.keys(p).length) return err('Tidak ada perubahan');
  await db.updateWorkspace(params.id, p); emit(params.id, 'ws'); return NextResponse.json({ ok: 1, ...p });
}
async function _DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!(await admin(params.id))) return err('Hanya admin', 403);
  const w = await db.workspaceById(params.id);
  if (!w || w.type !== 'team') return err('Folder pribadi tidak bisa dihapus');
  await db.deleteWorkspace(params.id); emit(params.id, 'ws'); return NextResponse.json({ ok: 1 });
}
export const PATCH = mon(_PATCH);
export const DELETE = mon(_DELETE);
