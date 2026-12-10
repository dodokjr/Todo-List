import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { limited } from '@/lib/limit';
import { namedMembers } from '@/lib/members';
import { parseSettings } from '@/lib/wsettings';
import type { Ev } from '@/lib/types';

// Catatan per folder. Disimpan sebagai event type 'note' (text = judul, data = JSON {body, pinned, updatedAt}),
// jadi tidak butuh koleksi/tab baru dan ikut terhapus bersama foldernya.
export const dynamic = 'force-dynamic';
const MAX_NOTES = 100;
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };

async function who(wid: string) {
  const uid = await getUid(); if (!uid) return null;
  const role = await db.memberRole(wid, uid);
  return role ? { uid, admin: role === 'admin' } : null;
}
function view(e: Ev) {
  let d: any = {}; try { d = JSON.parse(e.data || '{}'); } catch {}
  return { id: e.id, userId: e.userId, title: e.text, body: String(d.body || ''), pinned: !!d.pinned, updatedAt: String(d.updatedAt || e.createdAt) };
}
const clean = (b: any) => ({ title: String(b.title || '').trim().slice(0, 100), body: String(b.body || '').slice(0, 10000) });
const notesOf = (wid: string) => db.listEventsByType(wid, 'note');

async function _GET(_: Request, { params }: P) {
  if (!(await who(params.id))) return err('Dilarang', 403);
  const [list, ms, w] = await Promise.all([notesOf(params.id), namedMembers(params.id), db.workspaceById(params.id)]);
  const names = new Map(ms.map((m) => [m.userId, m.name]));
  return NextResponse.json({
    noteEdit: parseSettings(w?.settings).noteEdit,
    notes: list.map((e) => ({ ...view(e), author: names.get(e.userId) || 'Mantan anggota' })),
  });
}

async function _POST(req: Request, { params }: P) {
  const m = await who(params.id); if (!m) return err('Dilarang', 403);
  if (limited(`note:${m.uid}`, 30, 60000)) return err('Terlalu cepat, tunggu sebentar.', 429);
  const n = clean(await req.json().catch(() => ({})));
  if (!n.title) return err('Judul catatan wajib diisi');
  if ((await notesOf(params.id)).length >= MAX_NOTES) return err(`Maksimal ${MAX_NOTES} catatan per folder`);
  const id = nanoid(); const at = new Date().toISOString();
  await db.addEvent({ id, workspaceId: params.id, taskId: '', userId: m.uid, type: 'note', text: n.title, data: JSON.stringify({ body: n.body, pinned: false, updatedAt: at }), createdAt: at });
  emit(params.id, 'notes');
  return NextResponse.json({ ok: 1, id });
}

// Ubah isi ({id,title,body,updatedAt}) atau sematkan ({id,pinned})
async function _PATCH(req: Request, { params }: P) {
  const m = await who(params.id); if (!m) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({}));
  const [list, w] = await Promise.all([notesOf(params.id), db.workspaceById(params.id)]);
  const e = list.find((x) => x.id === b.id); if (!e) return err('Catatan tidak ditemukan (mungkin sudah dihapus)', 404);
  if (parseSettings(w?.settings).noteEdit === 'author' && e.userId !== m.uid && !m.admin) return err('Hanya pembuat atau admin yang boleh mengubah catatan ini', 403);
  const old = view(e);
  let { title, body, pinned, updatedAt } = old;
  if (typeof b.pinned === 'boolean') pinned = b.pinned;
  if (b.title !== undefined || b.body !== undefined) {
    // Cegah menimpa perubahan orang lain tanpa sadar
    if (b.updatedAt && b.updatedAt !== old.updatedAt) return err('Catatan ini baru saja diubah orang lain. Salin tulisanmu, lalu buka ulang catatannya.', 409);
    const n = clean({ title: b.title ?? title, body: b.body ?? body });
    if (!n.title) return err('Judul catatan wajib diisi');
    ({ title, body } = n); updatedAt = new Date().toISOString();
  }
  await db.updateEvent(e.id, { text: title, data: JSON.stringify({ body, pinned, updatedAt }) });
  emit(params.id, 'notes');
  return NextResponse.json({ ok: 1, updatedAt });
}

async function _DELETE(req: Request, { params }: P) {
  const m = await who(params.id); if (!m) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({}));
  const e = (await notesOf(params.id)).find((x) => x.id === id); if (!e) return err('Catatan tidak ditemukan', 404);
  if (e.userId !== m.uid && !m.admin) return err('Hanya pembuat atau admin yang boleh menghapus', 403);
  await db.deleteEvent(e.id); emit(params.id, 'notes');
  return NextResponse.json({ ok: 1 });
}

export const GET = mon(_GET);
export const POST = mon(_POST);
export const PATCH = mon(_PATCH);
export const DELETE = mon(_DELETE);
