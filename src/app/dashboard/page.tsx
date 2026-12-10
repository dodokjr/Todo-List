import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { getUser, myWorkspaces } from '@/lib/cached';
import DashboardHome from '@/components/DashboardHome';
import { outgoingFor } from '@/lib/requests';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Beranda · TodoFlow' };

// ====== SESUAIKAN: sumber jumlah anggota ======
// Membaca `memberCount` (angka) atau `members` (array) bila ada di data workspace.
// Kalau di lib/db jumlah anggota diambil lewat method terpisah, panggil di sini.
const memberCount = (w: object): number | undefined => {
  const r = w as { memberCount?: unknown; members?: unknown };
  if (typeof r.memberCount === 'number') return r.memberCount;
  if (Array.isArray(r.members)) return r.members.length;
  return undefined;
};

export default async function Dash() {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list, requests] = await Promise.all([getUser(uid), myWorkspaces(uid), outgoingFor(uid)]);
  if (!user) redirect('/login');

  // Data Productivity Studio (menyatu di beranda)
  const records = await Promise.all(list.map(async (w) => ({ workspace: w, tasks: await db.listTasks(w.id) })));
  // Penanggung jawab disimpan sebagai ID user: ubah jadi nama supaya tampil rapi di Team Workload
  const assigneeIds = [...new Set(records.flatMap(({ tasks }) => tasks.map((t) => t.assignee).filter(Boolean)))];
  const assigneeNames = new Map<string, string>(
    await Promise.all(assigneeIds.map(async (id) => [id, (await getUser(id))?.name || ''] as [string, string])),
  );
  const studioTasks = records.flatMap(({ workspace, tasks }) => tasks.map((t) => ({
    id: t.id, workspaceId: t.workspaceId, workspaceName: workspace.name, title: t.title,
    status: t.status, priority: t.priority, due: t.due || '', assignee: t.assignee || '',
    assigneeName: t.assignee ? (t.assignee === uid ? `${user.name} (kamu)` : assigneeNames.get(t.assignee) || 'Anggota tidak dikenal') : '',
  })));
  const plannerWorkspace = list.find((w) => w.type === 'personal') || list[0];

  return <DashboardHome name={user.name} requests={requests} studioTasks={studioTasks} plannerWorkspaceId={plannerWorkspace?.id || ''} folders={list.map((w) => ({ id: w.id, name: w.name, type: w.type, code: (w as { code?: string }).code, members: memberCount(w), visibility: (w as { visibility?: string }).visibility || 'private', description: (w as { description?: string }).description || '' }))} />;
}