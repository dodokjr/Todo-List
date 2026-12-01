import { db } from './db';
import type { Task, Workspace } from './types';
// Tugas milik pengguna di semua folder: ditugaskan padanya, atau dibuat olehnya bila tidak ada penanggung jawab.
export type MyTask = { t: Task; w: Workspace };
export async function myTasks(uid: string): Promise<MyTask[]> {
  const ws = await db.listWorkspaces(uid);
  const lists = await Promise.all(ws.map(async (w) => ((await db.listTasks(w.id)) || []).map((t) => ({ t, w }))));
  return lists.flat().filter(({ t }) => (t.assignee ? t.assignee === uid : t.createdBy === uid));
}
// Waktu (ISO) tugas diselesaikan oleh pengguna, dari log aktivitas semua foldernya
export async function doneTimes(uid: string, wsList?: Workspace[]): Promise<string[]> {
  const ws = wsList || (await db.listWorkspaces(uid));
  const evs = await Promise.all(ws.map((w) => db.listEvents(w.id).catch(() => [])));
  return evs.flat().filter((e) => e.userId === uid && e.type === 'activity' && e.text === 'memindahkan ke "Selesai"').map((e) => e.createdAt);
}
