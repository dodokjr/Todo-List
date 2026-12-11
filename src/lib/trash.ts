import type { Ev, Task } from './types';
import { parseDeps, wouldCycle } from './planx';
// Tempat Sampah: tugas yang dihapus disimpan sebagai event type 'trash' (taskId '' agar tidak muncul di kartu,
// text = ID tugas, data = JSON {task, needs, neededBy}). Tidak butuh kolom/koleksi baru di Firestore maupun Sheets.
export const TRASH_DAYS = 30;
const DAY = 86400000;
export type Trashed = { task: Task; needs: string[]; neededBy: string[] }; // needs: prasyaratnya; neededBy: tugas yang menunggunya

export function packTrash(task: Task, evs: Ev[]): string {
  const deps = parseDeps(evs);
  const neededBy = [...deps].filter(([, a]) => a.includes(task.id)).map(([id]) => id);
  return JSON.stringify({ task, needs: deps.get(task.id) || [], neededBy });
}
export function readTrash(e: Ev): Trashed | null {
  try { const d = JSON.parse(e.data); return d?.task?.id ? { task: d.task, needs: d.needs || [], neededBy: d.neededBy || [] } : null; } catch { return null; }
}
export const daysLeft = (deletedAt: string, now = Date.now()) => Math.max(0, Math.ceil((Date.parse(deletedAt) + TRASH_DAYS * DAY - now) / DAY));

// Tugas yang dipulihkan: timer yang masih berjalan dihentikan pada waktu hapus (waktu di tempat sampah tidak dihitung)
export function revive(task: Task, deletedAt: string, memberIds: Set<string>): Task {
  const run = Number(task.timerStart) ? Math.max(0, Math.round((Date.parse(deletedAt) - Number(task.timerStart)) / 1000)) : 0;
  return { ...task, timeSec: String(Number(task.timeSec || 0) + run), timerStart: '', reminded: '', assignee: memberIds.has(task.assignee) ? task.assignee : '' };
}
// Relasi prasyarat yang perlu ditulis ulang: lewati tugas yang sudah tidak ada dan yang akan membentuk lingkaran
export function restoreDeps(t: Trashed, evs: Ev[], alive: Set<string>): Map<string, string[]> {
  const deps = parseDeps(evs); const out = new Map<string, string[]>();
  const link = (task: string, pre: string) => {
    const cur = deps.get(task) || [];
    if (!alive.has(task) || !alive.has(pre) || cur.includes(pre) || cur.length >= 15 || wouldCycle(deps, task, pre)) return;
    deps.set(task, [...cur, pre]); out.set(task, deps.get(task)!);
  };
  for (const pre of t.needs) link(t.task.id, pre);
  for (const id of t.neededBy) link(id, t.task.id);
  return out;
}
