import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { limited } from '@/lib/limit';
import { myContact, peerOf, dmView, ping, GONE, isGone } from '@/lib/chat';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { contactId: string } };

// Riwayat 100 pesan terakhir
export async function GET(_: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const [ms, a, b] = await Promise.all([db.listDMs(c.id, 100), db.userById(c.userA), db.userById(c.userB)]);
  const nm = (id: string) => (id === c.userA ? a : b)?.name || 'Mantan pengguna';
  return NextResponse.json(ms.map((m) => dmView(m, nm(m.from))));
}
// Kirim pesan {text}; terkirim real-time ke kedua pihak
export async function POST(req: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  if (limited(`dm:${me}`, 25, 10000)) return err('Terlalu cepat, tunggu sebentar', 429);
  const b = await req.json().catch(() => ({})); const text = String(b.text || '').trim().slice(0, 1000);
  if (!text) return err('Pesan kosong');
  const m = { id: nanoid(), contactId: c.id, from: me, to: peerOf(c, me), text, createdAt: new Date().toISOString() };
  // Simpan dan ambil nama pengirim bersamaan, lalu langsung teruskan ke kedua pihak (lebih cepat dari berurutan)
  const [, self] = await Promise.all([db.addDM(m), db.userById(me)]);
  const out = dmView(m, self?.name || '?');
  ping(m.to, 'typing', { contactId: c.id, on: false }); // pesan terkirim = lawan bicara berhenti mengetik
  ping(m.to, 'dm', out); ping(me, 'dm', out); return NextResponse.json(out);
}
// Tandai percakapan sudah dibaca (lawan bicara diberi tahu real-time agar pesannya bercentang biru)
export async function PATCH(_: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const at = new Date().toISOString();
  await db.updateContact(c.id, c.userA === me ? { seenA: at } : { seenB: at });
  ping(me, 'seen', { contactId: c.id });
  ping(peerOf(c, me), 'read', { contactId: c.id, at }); // pengirim langsung melihat centang biru
  return NextResponse.json({ ok: 1 });
}
// Hapus pesan milik sendiri {id}: isinya diganti penanda (lihat GONE) dan kedua pihak diberi tahu real-time
export async function DELETE(req: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({})); const m = await db.dmById(String(id));
  if (!m || m.contactId !== c.id) return err('Pesan tidak ditemukan', 404);
  if (m.from !== me) return err('Hanya bisa menghapus pesanmu sendiri', 403);
  if (!isGone(m)) { await db.deleteDM(m.id); await db.addDM({ ...m, text: GONE }); }
  const d = { contactId: c.id, id: m.id }; ping(m.to, 'dmx', d); ping(me, 'dmx', d);
  return NextResponse.json({ ok: 1 });
}