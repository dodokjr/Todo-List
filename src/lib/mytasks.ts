import { db } from './db';
import type { Task, Workspace } from './types';
import { DONE_TEXT } from './streak';
import { revivedDays } from './revive';
// Tugas milik pengguna di semua folder: ditugaskan padanya, atau dibuat olehnya bila tidak ada penanggung jawab.
export type MyTask = { t: Task; w: Workspace };
export async function myTasks(uid: string): Promise<MyTask[]> {
  const ws = await db.listWorkspaces(uid);
  const lists = await Promise.all(ws.map(async (w) => ((await db.listTasks(w.id)) || []).map((t) => ({ t, w }))));
  return lists.flat().filter(({ t }) => (t.assignee ? t.assignee === uid : t.createdBy === uid));
}
// Bahan streak pengguna dari log semua foldernya: waktu (ISO) tugas diselesaikan dan hari yang dihidupkan lewat kuis
export async function streakData(uid: string, wsList?: Workspace[]) {
  const ws = wsList || (await db.listWorkspaces(uid));
  const evs = (await Promise.all(ws.map((w) => db.listEvents(w.id).catch(() => [])))).flat().filter((e) => e.userId === uid);
  return { done: evs.filter((e) => e.type === 'activity' && e.text === DONE_TEXT).map((e) => e.createdAt), frozen: revivedDays(evs), evs, ws };
}
