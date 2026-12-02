import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { ping } from '@/lib/chat';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };
async function admin(id: string) { const u = await getUid(); return u && (await db.memberRole(id, u)) === 'admin' ? u : null; }
export const dynamic = 'force-dynamic';
// Admin: daftar permintaan gabung yang menunggu
async function _GET(_: Request, { params }: P) {
  if (!(await admin(params.id))) return err('Hanya admin', 403);
  const rs = await db.listRequests(params.id);
  return NextResponse.json(await Promise.all(rs.map(async (r) => { const x = await db.userById(r.userId); return { id: r.id, userId: r.userId, name: x?.name || '?', email: x?.email || '', createdAt: r.createdAt }; })));
}
// Admin: setujui atau tolak ({requestId, action: 'approve' | 'reject'})
async function _PATCH(req: Request, { params }: P) {
  if (!(await admin(params.id))) return err('Hanya admin yang boleh memproses permintaan', 403);
  const b = await req.json().catch(() => ({}));
  if (!['approve', 'reject'].includes(b.action)) return err('Aksi tidak valid');
  const r = await db.requestById(String(b.requestId));
  if (!r || r.workspaceId !== params.id) return err('Permintaan tidak ditemukan atau sudah diproses', 404);
  if (b.action === 'approve' && !(await db.isMember(params.id, r.userId))) await db.addMember({ workspaceId: params.id, userId: r.userId, role: 'member' });
  await db.deleteRequest(r.id); emit(params.id, 'members');
  try { const w = await db.workspaceById(params.id); ping(r.userId, 'group', { kind: b.action === 'approve' ? 'approved' : 'rejected', wid: params.id, wsName: w?.name || 'Grup', at: Date.now() }); } catch {} // pemohon diberi tahu hasilnya
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const PATCH = mon(_PATCH);
