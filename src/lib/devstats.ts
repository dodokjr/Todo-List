import { db } from './db';
import { allMarks, type Mark } from './badges';
import { isOnline, lastSeenOf } from './presence';
import type { FolderRow } from './folders';
export type UserRow = { id: string; name: string; email: string; lastSeen: string; online: boolean; folders: number; badge?: Mark | null };
// Ringkasan seluruh data untuk dashboard developer
export async function snapshot() {
  const [users, wss, members, tasks, msgs, alerts] = await Promise.all([db.listUsers(), db.listAllWorkspaces(), db.listAllMembers(), db.listAllTasks(), db.listAllMessages(), db.listAlerts()]);
  const marks = await allMarks();
  const uMap = new Map(users.map((u) => [u.id, u]));
  const cnt = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) || 0) + 1);
  const mc = new Map<string, number>(), tc = new Map<string, number>(), gc = new Map<string, number>(), uf = new Map<string, number>(); const last = new Map<string, string>();
  const seen = (w: string, t: string) => { if (t && t > (last.get(w) || '')) last.set(w, t); };
  members.forEach((m) => { cnt(mc, m.workspaceId); cnt(uf, m.userId); });
  tasks.forEach((t) => { cnt(tc, t.workspaceId); seen(t.workspaceId, t.createdAt); });
  msgs.forEach((m) => { cnt(gc, m.workspaceId); seen(m.workspaceId, m.createdAt); });
  const folders: FolderRow[] = wss.map((w) => ({
    id: w.id, name: w.name, type: w.type, code: w.code, visibility: w.visibility || 'private', ownerId: w.ownerId, ownerName: uMap.get(w.ownerId)?.name || '(dihapus)', ownerExists: uMap.has(w.ownerId),
    members: mc.get(w.id) || 0, tasks: tc.get(w.id) || 0, messages: gc.get(w.id) || 0, lastActivity: last.get(w.id) || '',
  }));
  const rows: UserRow[] = users.map((u) => ({ id: u.id, name: u.name, email: u.email, lastSeen: lastSeenOf(u.id, u.lastSeen), online: isOnline(u.id), folders: uf.get(u.id) || 0, badge: marks.get(u.id) || null }))
    .sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeen.localeCompare(a.lastSeen) || a.name.localeCompare(b.name, 'id'));
  return { users: rows, folders, alerts: alerts.filter((a) => a.kind !== 'maintenance' && a.kind !== 'push' && a.kind !== 'badge'), totals: { users: users.length, online: rows.filter((u) => u.online).length, folders: folders.length, tasks: tasks.length, messages: msgs.length } };
}
