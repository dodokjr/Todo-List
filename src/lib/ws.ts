import { nanoid, customAlphabet } from 'nanoid';
import { db } from './db';
export const newCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);
export async function mkWs(owner: string, name: string, type: 'personal' | 'team', visibility: 'public' | 'private' = 'private', description = '') {
  const w = { id: nanoid(), code: newCode(), name, type, ownerId: owner, visibility: type === 'team' ? visibility : 'private', description };
  await db.createWorkspace(w); await db.addMember({ workspaceId: w.id, userId: owner, role: 'admin' }); return w;
}
