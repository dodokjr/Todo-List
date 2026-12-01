import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { myTasks } from '@/lib/mytasks';
import TodayView from '@/components/TodayView';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hari Ini · TodoFlow' };
export default async function Page() {
  const uid = await getUid(); if (!uid) redirect('/login');
  const [user, all] = await Promise.all([db.userById(uid), myTasks(uid)]);
  if (!user) redirect('/login');
  const rows = all.filter(({ t }) => t.status !== 'done').map(({ t, w }) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, due: t.due || '', wid: w.id, ws: w.name, labels: t.labels || '' }));
  return <TodayView name={user.name} rows={rows} />;
}
