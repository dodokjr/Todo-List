import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { logEv } from '@/lib/log';
import { emit } from '@/lib/bus';
import { namedMembers } from '@/lib/members';
import { mentionedIds } from '@/lib/taskx';
import { notifyMention } from '@/lib/tasknotify';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };
async function who(id: string) { const u = await getUid(); return u && (await db.isMember(id, u)) ? u : null; }
// Catatan punya rute sendiri (/notes) supaya log tetap ringan. Kebiasaan bersifat pribadi: hanya dikirim ke pemiliknya
async function _GET(_: Request, { params }: P) { const u = await who(params.id); if (!u) return err('Dilarang', 403); return NextResponse.json((await db.listEvents(params.id)).filter((e) => e.type !== 'note' && e.type !== 'trash' && (!(e.type === 'habit' || e.type === 'habitlog') || e.userId === u))); }
// Tambah komentar ({taskId,text}) atau template checklist ({kind:'template',text,data})
async function _POST(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  const b = await req.json(); const text = String(b.text || '').trim().slice(0, 1000); if (!text) return err('Teks wajib diisi');
  if (b.kind === 'template') await logEv(params.id, '', u, 'template', text.slice(0, 60), String(b.data || '[]').slice(0, 20000));
  else { const t = await db.taskById(String(b.taskId)); if (!t || t.workspaceId !== params.id) return err('Tugas tidak ditemukan', 404); await logEv(params.id, t.id, u, 'comment', text); if (text.includes('@')) { const ids = mentionedIds(text, await namedMembers(params.id)); if (ids.length) await notifyMention(ids, { id: t.id, workspaceId: params.id, title: t.title }, u); } }
  return NextResponse.json({ ok: 1 });
}
// Hapus template, atau komentar milik sendiri
async function _DELETE(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  const { id } = await req.json(); const e = (await db.listEvents(params.id)).find((x) => x.id === id);
  if (!e || !(e.type === 'template' || (e.type === 'comment' && e.userId === u))) return err('Tidak bisa dihapus', 403);
  await db.deleteEvent(id); emit(params.id, 'log'); return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const DELETE = mon(_DELETE);
