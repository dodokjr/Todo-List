import { db } from './db';
import { myWorkspaces, getUser } from './cached';
// Gabungan data permintaan gabung untuk UI.
export type PendingIn = { id: string; workspaceId: string; wsName: string; userId: string; name: string; email: string; createdAt: string };
export type PendingOut = { id: string; workspaceId: string; wsName: string; createdAt: string };

// Permintaan masuk ke grup privat yang kamu admin-i
export async function incomingFor(uid: string): Promise<PendingIn[]> {
  const teams = (await myWorkspaces(uid)).filter((w) => w.type === 'team');
  const adminOf = (await Promise.all(teams.map(async (w) => ((await db.memberRole(w.id, uid)) === 'admin' ? w : null)))).filter(Boolean) as typeof teams;
  const per = await Promise.all(adminOf.map(async (w) => {
    const rs = await db.listRequests(w.id);
    return Promise.all(rs.map(async (r) => { const x = await getUser(r.userId); return { id: r.id, workspaceId: w.id, wsName: w.name, userId: r.userId, name: x?.name || '?', email: x?.email || '', createdAt: r.createdAt }; }));
  }));
  return per.flat();
}

// Permintaan yang kamu kirim dan masih menunggu
export async function outgoingFor(uid: string): Promise<PendingOut[]> {
  const rs = await db.requestsByUser(uid);
  const out = await Promise.all(rs.map(async (r) => { const w = await db.workspaceById(r.workspaceId); return w ? { id: r.id, workspaceId: w.id, wsName: w.name, createdAt: r.createdAt } : null; }));
  return out.filter(Boolean) as PendingOut[];
}
