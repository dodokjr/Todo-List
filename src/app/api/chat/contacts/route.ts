import { preview } from '@/lib/stickers';
import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { isOnline, lastSeenOf } from '@/lib/presence';
import { limited } from '@/lib/limit';
import { peerOf, seenOf, ping, isGone } from '@/lib/chat';
import { DEV_ID, DEV_NAME, ensureDevContact } from '@/lib/devchat';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

// Daftar teman, permintaan masuk/keluar, dan ID milik sendiri
async function _GET() {
  const me = await getUid(); if (!me) return err('Belum login', 401);
  const self0 = await db.userById(me); if (!self0) return err('Belum login', 401);
  await ensureDevContact(me); // kontak Developer selalu ada
  const [self, cs, dms] = await Promise.all([db.userById(me), db.contactsOf(me), db.dmsOf(me)]);
  if (!self) return err('Belum login', 401);
  const rows = await Promise.all(cs.map(async (c) => { const id = peerOf(c, me); const x: any = id === DEV_ID ? { name: DEV_NAME, lastSeen: '' } : await db.userById(id); return { c, id, x }; }));
  const live = rows.filter((r) => r.x);
  const friends = live.filter((r) => r.c.status === 'accepted').map(({ c, id, x }) => {
    const mine = dms.filter((m) => m.contactId === c.id); const last = mine[mine.length - 1]; const seen = seenOf(c, me);
    return { contactId: c.id, userId: id, name: x!.name, pinned: id === DEV_ID, online: id === DEV_ID ? false : isOnline(id), lastSeen: id === DEV_ID ? '' : lastSeenOf(id, x!.lastSeen), peerSeen: seenOf(c, id), unread: mine.filter((m) => !isGone(m) && m.to === me && m.createdAt > seen).length, last: last ? { text: isGone(last) ? (last.from === me ? 'Kamu menghapus pesan' : 'Pesan telah dihapus') : preview(last.text), createdAt: last.createdAt, mine: last.from === me } : null };
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.last?.createdAt || '').localeCompare(a.last?.createdAt || '') || a.name.localeCompare(b.name, 'id'));
  const pend = (inbound: boolean) => live.filter((r) => r.c.status === 'pending' && (r.c.userB === me) === inbound).map(({ c, id, x }) => ({ contactId: c.id, userId: id, name: x!.name, createdAt: c.createdAt }));
  return NextResponse.json({ me: { id: me, name: self.name }, friends, incoming: pend(true), outgoing: pend(false) });
}

// Tambah teman lewat ID pengguna: {userId}. Bila orang itu sudah lebih dulu mengirim permintaan, langsung berteman.
async function _POST(req: Request) {
  const me = await getUid(); if (!me) return err('Belum login', 401);
  if (limited(`addfriend:${me}`, 15, 600000)) return err('Terlalu banyak percobaan, coba lagi nanti', 429);
  const b = await req.json().catch(() => ({})); const id = String(b.userId || '').trim();
  if (!id) return err('Masukkan ID pengguna');
  if (id === me) return err('Itu ID kamu sendiri');
  const [self, target] = await Promise.all([db.userById(me), db.userById(id)]);
  if (!self) return err('Belum login', 401);
  if (!target) return err('ID pengguna tidak ditemukan', 404);
  const ex = await db.contactBetween(me, id);
  if (ex) {
    if (ex.status === 'accepted') return err('Kalian sudah berteman');
    if (ex.userA === me) return err('Permintaan sudah dikirim, menunggu persetujuan');
    await db.updateContact(ex.id, { status: 'accepted' }); ping(id, 'contacts', { kind: 'accepted', name: self.name });
    return NextResponse.json({ status: 'accepted', name: target.name });
  }
  await db.createContact({ id: nanoid(), userA: me, userB: id, status: 'pending', createdAt: new Date().toISOString(), seenA: '', seenB: '' });
  ping(id, 'contacts', { kind: 'request', name: self.name });
  return NextResponse.json({ status: 'pending', name: target.name }, { status: 201 });
}

// {contactId, action}: accept (penerima), decline | cancel | remove (hapus teman + riwayat chat)
async function _PATCH(req: Request) {
  const me = await getUid(); if (!me) return err('Belum login', 401);
  const b = await req.json().catch(() => ({})); const c = await db.contactById(String(b.contactId || ''));
  if (!c || (c.userA !== me && c.userB !== me)) return err('Tidak ditemukan', 404);
  const other = peerOf(c, me); const self = await db.userById(me);
  if (other === DEV_ID) return err('Kontak Developer bersifat permanen dan tidak bisa dihapus', 403);
  switch (b.action) {
    case 'accept':
      if (c.userB !== me || c.status !== 'pending') return err('Tidak bisa diterima');
      await db.updateContact(c.id, { status: 'accepted' }); ping(other, 'contacts', { kind: 'accepted', name: self?.name || '' }); break;
    case 'decline': case 'cancel': case 'remove':
      await db.deleteDMsOf(c.id); await db.deleteContact(c.id); ping(other, 'contacts', { kind: 'removed' }); break;
    default: return err('Aksi tidak dikenal');
  }
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const PATCH = mon(_PATCH);
