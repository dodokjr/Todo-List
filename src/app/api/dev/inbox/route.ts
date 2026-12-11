import { sendPush } from '@/lib/push';
import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { limited } from '@/lib/limit';
import { ping, dmView, isGone } from '@/lib/chat';
import { DEV_ID, DEV_NAME } from '@/lib/devchat';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// Kotak masuk Developer: percakapan pengguna yang menghubungi developer lewat chat.
async function convo(id: unknown) {
  const c = await db.contactById(String(id || ''));
  return c && c.userB === DEV_ID && c.status === 'accepted' ? c : null;
}
// GET: daftar percakapan  |  GET ?contactId=: isi percakapan (100 pesan terakhir)
async function _GET(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const cid = new URL(req.url).searchParams.get('contactId');
  if (cid) {
    const c = await convo(cid); if (!c) return err('Tidak ditemukan', 404);
    const [ms, u] = await Promise.all([db.listDMs(c.id, 100), db.userById(c.userA)]);
    return NextResponse.json(ms.map((m) => dmView(m, m.from === DEV_ID ? DEV_NAME : u?.name || 'Mantan pengguna')));
  }
  const [cs, dms] = await Promise.all([db.contactsOf(DEV_ID), db.dmsOf(DEV_ID)]);
  const rows = await Promise.all(cs.filter((c) => c.userB === DEV_ID && c.status === 'accepted').map(async (c) => {
    const u = await db.userById(c.userA); if (!u) return null;
    const mine = dms.filter((m) => m.contactId === c.id); const last = mine[mine.length - 1];
    return {
      contactId: c.id, userId: c.userA, name: u.name,
      unread: mine.filter((m) => m.from !== DEV_ID && !isGone(m) && m.createdAt > (c.seenB || '')).length,
      last: last ? { text: isGone(last) ? 'Pesan telah dihapus' : last.text, createdAt: last.createdAt, mine: last.from === DEV_ID } : null,
    };
  }));
  const list = rows.filter(Boolean) as NonNullable<(typeof rows)[number]>[];
  list.sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0) || (b.last?.createdAt || '').localeCompare(a.last?.createdAt || '') || a.name.localeCompare(b.name, 'id'));
  return NextResponse.json({ list: list.filter((r) => r.last || r.unread), unread: list.reduce((n, r) => n + r.unread, 0) });
}
// POST {contactId, text}: balas pengguna sebagai Developer (terkirim real-time)
async function _POST(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  if (limited('devdm', 60, 10000)) return err('Terlalu cepat, tunggu sebentar', 429);
  const b = await req.json().catch(() => ({})); const c = await convo(b.contactId); if (!c) return err('Tidak ditemukan', 404);
  const text = String(b.text || '').trim().slice(0, 1000); if (!text) return err('Pesan kosong');
  const m = { id: nanoid(), contactId: c.id, from: DEV_ID, to: c.userA, text, createdAt: new Date().toISOString() };
  await db.addDM(m); const out = dmView(m, DEV_NAME);
  await db.updateContact(c.id, { seenB: m.createdAt }); // membalas = percakapan dianggap sudah dibaca
  ping(c.userA, 'typing', { contactId: c.id, on: false }); ping(c.userA, 'dm', out);
  await sendPush(c.userA, { title: DEV_NAME, body: text, href: '/dashboard/chat?c=dev', tag: `dm-${c.id}` });
  return NextResponse.json(out);
}
// PATCH {contactId}: tandai sudah dibaca (pengguna melihat centang biru)
async function _PATCH(req: Request) {
  if (!(await isDev())) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({})); const c = await convo(b.contactId); if (!c) return err('Tidak ditemukan', 404);
  const at = new Date().toISOString(); await db.updateContact(c.id, { seenB: at });
  ping(c.userA, 'read', { contactId: c.id, at }); return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const PATCH = mon(_PATCH);
