import { db } from './db';
// Kontak Developer: teman permanen di chat setiap pengguna.
// Developer login lewat .env (bukan baris di tabel pengguna), jadi ia diwakili ID tetap DEV_ID.
// Tiap pengguna punya satu baris kontak berisi `dev-<uid>` (userA = pengguna, userB = DEV_ID, status accepted).
// Dengan begitu pesan, centang dibaca, dan lencana belum-dibaca memakai jalur chat yang sama, tanpa mengubah skema database.
export const DEV_ID = 'developer';
export const DEV_NAME = 'Developer';
export const devContactId = (uid: string) => `dev-${uid}`;
export const isDevPeer = (c: { userA: string; userB: string }) => c.userA === DEV_ID || c.userB === DEV_ID;
// Dipastikan ada setiap kali daftar chat dimuat (dibuat otomatis untuk pengguna lama maupun baru)
export async function ensureDevContact(uid: string) {
  const id = devContactId(uid);
  const ex = await db.contactById(id);
  if (ex) { if (ex.status !== 'accepted') await db.updateContact(id, { status: 'accepted' }); return; }
  await db.createContact({ id, userA: uid, userB: DEV_ID, status: 'accepted', createdAt: new Date().toISOString(), seenA: '', seenB: '' });
}
