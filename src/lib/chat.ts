import { db } from './db';
import { emit } from './bus';
import type { Contact, DM } from './types';
import { parseReacts } from './stickers';
// Chat pribadi antar teman. Teman ditambah lewat ID pengguna; pihak penerima harus menerima dulu.
export const peerOf = (c: Contact, me: string) => (c.userA === me ? c.userB : c.userA);
export const seenOf = (c: Contact, me: string) => (c.userA === me ? c.seenA : c.seenB) || '';
// Pesan yang dihapus tidak benar-benar hilang dari riwayat: isinya diganti penanda ini (tanpa mengubah skema database),
// supaya kedua pihak melihat "Pesan ini telah dihapus" dan bukan pesan yang tiba-tiba lenyap.
export const GONE = '[[pesan-dihapus]]';
export const isGone = (m: { text: string }) => m.text === GONE;
export const dmView = (m: DM, name: string) => ({ id: m.id, contactId: m.contactId, from: m.from, to: m.to, name, text: isGone(m) ? '' : m.text, createdAt: m.createdAt, deleted: isGone(m), reacts: isGone(m) ? {} : parseReacts(m.reacts), replyTo: m.replyTo || '' });
// Kirim sinyal real-time ke satu pengguna (lewat koneksi SSE /api/presence miliknya). Format di kabel: "<tipe>+<json>".
// Pemanggil boleh menulis tipe dengan atau tanpa tanda "+" ('dm+' dan 'dm' sama). Sebelumnya tipe 'dm+' menjadi "dm++{...}"
// sehingga JSON.parse di klien gagal diam-diam dan chat baru muncul hanya lewat polling 30 detik.
export const ping = (uid: string, type: string, data?: unknown) => {
  const t = type.replace(/\+$/, '');
  emit('u:' + uid, data === undefined ? t : t + '+' + JSON.stringify(data));
};
// Kirim sinyal ke admin grup (mis. permintaan gabung baru)
export async function pingAdmins(wid: string, type: string, data: unknown, except?: string) {
  try { for (const m of await db.listMembers(wid)) if (m.role === 'admin' && m.userId !== except) ping(m.userId, type, data); } catch {}
}

// Hanya pihak dalam pertemanan yang sudah diterima yang boleh membaca/mengirim
export async function myContact(contactId: string, me: string | null) {
  if (!me) return null; const c = await db.contactById(contactId);
  return c && c.status === 'accepted' && (c.userA === me || c.userB === me) ? c : null;
}
export async function summary(me: string) {
  const cs = await db.contactsOf(me);
  // Hanya ambil pesan yang lebih baru dari terakhir dibaca, bukan seluruh riwayat (dipanggil di setiap pindah halaman)
  const fresh = await Promise.all(cs.filter((c) => c.status === 'accepted').map((c) => db.listDMsSince(c.id, seenOf(c, me))));
  const unread = fresh.flat().filter((m) => !isGone(m) && m.to === me).length;
  const requests = cs.filter((c) => c.status === 'pending' && c.userB === me).length;
  return { unread, requests };
}