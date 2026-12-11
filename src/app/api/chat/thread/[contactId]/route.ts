import { sendPush } from '@/lib/push';
import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { limited } from '@/lib/limit';
import { DEV_ID, DEV_NAME } from '@/lib/devchat';
import { stickerOf, preview, validReaction, parseReacts, toggleReact } from '@/lib/stickers';
import { myContact, peerOf, dmView, ping, GONE, isGone } from '@/lib/chat';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { contactId: string } };

// Riwayat 100 pesan terakhir
async function _GET(_: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const [ms, a, b] = await Promise.all([db.listDMs(c.id, 100), db.userById(c.userA), c.userB === DEV_ID ? Promise.resolve(null) : db.userById(c.userB)]);
  const nm = (id: string) => (id === DEV_ID ? DEV_NAME : (id === c.userA ? a : b)?.name || 'Mantan pengguna');
  return NextResponse.json(ms.map((m) => dmView(m, nm(m.from))));
}
// Kirim pesan {text}; terkirim real-time ke kedua pihak
async function _POST(req: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  if (limited(`dm:${me}`, 25, 10000)) return err('Terlalu cepat, tunggu sebentar', 429);
  const b = await req.json().catch(() => ({})); const text = String(b.text || '').trim().slice(0, 1000);
  if (!text) return err('Pesan kosong');
  if (text.startsWith('[[stk:') && !stickerOf(text)) return err('Stiker tidak valid'); // hanya stiker dari sumber yang diizinkan
  let replyTo = String(b.replyTo || '');
  if (replyTo) { const r = await db.dmById(replyTo); if (!r || r.contactId !== c.id || isGone(r)) replyTo = ''; }
  const m = { id: nanoid(), contactId: c.id, from: me, to: peerOf(c, me), text, createdAt: new Date().toISOString(), reacts: '', replyTo };
  // Simpan dan ambil nama pengirim bersamaan, lalu langsung teruskan ke kedua pihak (lebih cepat dari berurutan)
  const [, self] = await Promise.all([db.addDM(m), db.userById(me)]);
  const out = dmView(m, self?.name || '?');
  ping(m.to, 'typing', { contactId: c.id, on: false }); // pesan terkirim = lawan bicara berhenti mengetik
  ping(m.to, 'dm', out); ping(me, 'dm', out);
  await sendPush(m.to, { title: self?.name || 'Pesan baru', body: preview(text), href: `/dashboard/chat?c=${c.id}`, tag: `dm-${c.id}` }); // hanya bila penerima sedang offline
  return NextResponse.json(out);
}
// Tanpa body: tandai percakapan sudah dibaca (lawan bicara diberi tahu real-time agar pesannya bercentang biru).
// Dengan {id, emoji}: beri/batalkan reaksi pada pesan; kedua pihak diberi tahu lewat "dmr".
async function _PATCH(req: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const b = await req.json().catch(() => ({}));
  if (b && b.id) {
    if (!validReaction(b.emoji)) return err('Emoji tidak valid');
    if (limited(`dmr:${me}`, 40, 10000)) return err('Terlalu cepat, tunggu sebentar', 429);
    const m = await db.dmById(String(b.id)); if (!m || m.contactId !== c.id || isGone(m)) return err('Pesan tidak ditemukan', 404);
    const r = toggleReact(parseReacts(m.reacts), b.emoji, me); if (!r) return err('Terlalu banyak jenis reaksi');
    await db.updateDM(m.id, { reacts: Object.keys(r).length ? JSON.stringify(r) : '' });
    const d = { contactId: c.id, id: m.id, reacts: r }; ping(m.to, 'dmr', d); ping(m.from, 'dmr', d);
    return NextResponse.json({ ok: 1, reacts: r });
  }
  const at = new Date().toISOString();
  await db.updateContact(c.id, c.userA === me ? { seenA: at } : { seenB: at });
  ping(me, 'seen', { contactId: c.id });
  ping(peerOf(c, me), 'read', { contactId: c.id, at }); // pengirim langsung melihat centang biru
  return NextResponse.json({ ok: 1 });
}
// Hapus pesan milik sendiri {id}: isinya diganti penanda (lihat GONE) dan kedua pihak diberi tahu real-time
async function _DELETE(req: Request, { params }: P) {
  const me = await getUid(); const c = await myContact(params.contactId, me); if (!c || !me) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({})); const m = await db.dmById(String(id));
  if (!m || m.contactId !== c.id) return err('Pesan tidak ditemukan', 404);
  if (m.from !== me) return err('Hanya bisa menghapus pesanmu sendiri', 403);
  if (!isGone(m)) { await db.deleteDM(m.id); await db.addDM({ ...m, text: GONE }); }
  const d = { contactId: c.id, id: m.id }; ping(m.to, 'dmx', d); ping(me, 'dmx', d);
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const POST = mon(_POST);
export const PATCH = mon(_PATCH);
export const DELETE = mon(_DELETE);
