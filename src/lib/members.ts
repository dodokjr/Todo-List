import { db } from './db';
// Anggota grup beserta namanya (untuk mention). Dibatasi 200 anggota.
export async function namedMembers(wid: string): Promise<{ userId: string; name: string }[]> {
  const ms = (await db.listMembers(wid)).slice(0, 200);
  const us = await Promise.all(ms.map((m) => db.userById(m.userId)));
  return ms.map((m, i) => ({ userId: m.userId, name: us[i]?.name || '' })).filter((m) => m.name);
}
