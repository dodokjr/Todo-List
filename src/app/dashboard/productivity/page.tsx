import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import ProductivityStudio from '@/components/ProductivityStudio';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Productivity Studio · TodoFlow' };

export default async function ProductivityPage() {
  const uid = await getUid();
  if (!uid) redirect('/login');
  const spaces = await db.listWorkspaces(uid);
  const records = await Promise.all(spaces.map(async (w) => ({ workspace: w, tasks: await db.listTasks(w.id) })));
  const tasks = records.flatMap(({ workspace, tasks }) => tasks.map((t) => ({
    id: t.id, workspaceId: t.workspaceId, workspaceName: workspace.name, title: t.title,
    status: t.status, priority: t.priority, due: t.due || '', assignee: t.assignee || '',
  })));
  const plannerWorkspace = spaces.find((w) => w.type === 'personal') || spaces[0];
  const user = await db.userById(uid);
  return <ProductivityStudio name={user?.name || 'Pengguna'} tasks={tasks} plannerWorkspaceId={plannerWorkspace?.id || ''} />;
}
