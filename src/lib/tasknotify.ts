import { db } from './db';
import { ping } from './chat';
import { sendPush } from './push';
// Notifikasi real-time (lewat SSE pribadi) untuk kejadian tugas & grup. Tidak pernah melempar error: notifikasi gagal tidak boleh menggagalkan aksi utamanya.
// Format di klien (NotifyCenter): "task+{json}" dan "group+{json}".
export type TaskNote = { kind: 'assigned' | 'done' | 'due' | 'mention'; tid: string; wid: string; title: string; by: string; wsName: string; at: number };

// Tugas diberikan / dialihkan ke seseorang (bukan ke diri sendiri)
export async function notifyAssigned(t: { id: string; workspaceId: string; title: string; assignee: string }, by: string) {
  if (!t.assignee || t.assignee === by) return;
  try {
    const [u, w] = await Promise.all([db.userById(by), db.workspaceById(t.workspaceId)]);
    const note: TaskNote = { kind: 'assigned', tid: t.id, wid: t.workspaceId, title: t.title, by: u?.name || 'Seseorang', wsName: w?.name || 'Grup', at: Date.now() };
    ping(t.assignee, 'task', note);
    await sendPush(t.assignee, { title: 'Tugas baru untukmu', body: `${note.by} menugaskan "${t.title}" di ${note.wsName}`, href: `/dashboard/${t.workspaceId}`, tag: `task-${t.id}` });
  } catch {}
}
// Tugas yang kamu buat diselesaikan orang lain
export async function notifyDone(t: { id: string; workspaceId: string; title: string; createdBy: string }, by: string) {
  if (!t.createdBy || t.createdBy === by) return;
  try {
    const [u, w] = await Promise.all([db.userById(by), db.workspaceById(t.workspaceId)]);
    const note: TaskNote = { kind: 'done', tid: t.id, wid: t.workspaceId, title: t.title, by: u?.name || 'Seseorang', wsName: w?.name || 'Grup', at: Date.now() };
    ping(t.createdBy, 'task', note);
    await sendPush(t.createdBy, { title: 'Tugas selesai', body: `${note.by} menyelesaikan "${t.title}"`, href: `/dashboard/${t.workspaceId}`, tag: `done-${t.id}` });
  } catch {}
}
export type GroupNote = { kind: 'join-request' | 'approved' | 'rejected'; wid: string; wsName: string; name?: string; at: number };

// Seseorang di-@mention di komentar tugas / chat grup (bukan menyebut diri sendiri)
export async function notifyMention(to: string[], t: { id: string; workspaceId: string; title: string }, by: string) {
  try {
    const [u, w] = await Promise.all([db.userById(by), db.workspaceById(t.workspaceId)]);
    for (const id of to) {
      if (id === by) continue;
      const note: TaskNote = { kind: 'mention', tid: t.id, wid: t.workspaceId, title: t.title, by: u?.name || 'Seseorang', wsName: w?.name || 'Grup', at: Date.now() };
      ping(id, 'task', note);
      await sendPush(id, { title: `${note.by} menyebutmu`, body: `Di "${t.title}" (${note.wsName})`, href: `/dashboard/${t.workspaceId}`, tag: `mention-${t.id}` });
    }
  } catch {}
}
