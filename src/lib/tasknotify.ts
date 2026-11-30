import { db } from './db';
import { ping } from './chat';
// Notifikasi real-time (lewat SSE pribadi) untuk kejadian tugas & grup. Tidak pernah melempar error: notifikasi gagal tidak boleh menggagalkan aksi utamanya.
// Format di klien (NotifyCenter): "task+{json}" dan "group+{json}".
export type TaskNote = { kind: 'assigned' | 'done' | 'due'; tid: string; wid: string; title: string; by: string; wsName: string; at: number };

// Tugas diberikan / dialihkan ke seseorang (bukan ke diri sendiri)
export async function notifyAssigned(t: { id: string; workspaceId: string; title: string; assignee: string }, by: string) {
  if (!t.assignee || t.assignee === by) return;
  try {
    const [u, w] = await Promise.all([db.userById(by), db.workspaceById(t.workspaceId)]);
    const note: TaskNote = { kind: 'assigned', tid: t.id, wid: t.workspaceId, title: t.title, by: u?.name || 'Seseorang', wsName: w?.name || 'Grup', at: Date.now() };
    ping(t.assignee, 'task', note);
  } catch {}
}
// Tugas yang kamu buat diselesaikan orang lain
export async function notifyDone(t: { id: string; workspaceId: string; title: string; createdBy: string }, by: string) {
  if (!t.createdBy || t.createdBy === by) return;
  try {
    const [u, w] = await Promise.all([db.userById(by), db.workspaceById(t.workspaceId)]);
    const note: TaskNote = { kind: 'done', tid: t.id, wid: t.workspaceId, title: t.title, by: u?.name || 'Seseorang', wsName: w?.name || 'Grup', at: Date.now() };
    ping(t.createdBy, 'task', note);
  } catch {}
}
export type GroupNote = { kind: 'join-request' | 'approved' | 'rejected'; wid: string; wsName: string; name?: string; at: number };
