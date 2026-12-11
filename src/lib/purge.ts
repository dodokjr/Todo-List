import { db } from './db';
import { clearMark } from './badges';
import { emit } from './bus';
// Hapus pengguna beserta jejaknya. Dijalankan dari dashboard developer.
export async function purgeUser(uid: string) {
  for (const w of await db.listWorkspaces(uid)) {
    if (w.type !== 'team') { if (w.ownerId === uid) await db.deleteWorkspace(w.id); else await db.removeMember(w.id, uid); continue; }
    await db.removeMember(w.id, uid);
    const rest = await db.listMembers(w.id);
    if (!rest.length) { await db.deleteWorkspace(w.id); emit(w.id, 'ws'); continue; }
    // Pastikan grup tetap punya admin & pemilik
    let admin = rest.find((m) => m.role === 'admin');
    if (!admin) { admin = rest[0]; await db.setRole(w.id, admin.userId, 'admin'); }
    if (w.ownerId === uid) await db.updateWorkspace(w.id, { ownerId: admin.userId });
    emit(w.id, 'members');
  }
  for (const r of await db.requestsByUser(uid)) await db.deleteRequest(r.id);
  for (const c of await db.contactsOf(uid)) {
    await db.deleteDMsOf(c.id); await db.deleteContact(c.id);
    emit('u:' + (c.userA === uid ? c.userB : c.userA), 'contacts+' + JSON.stringify({ kind: 'removed' }));
  }
  await clearMark(uid);
  await db.deleteUser(uid);
}
