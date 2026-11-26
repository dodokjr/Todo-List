import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { incomingFor, outgoingFor } from '@/lib/requests';
import AppHub from '@/components/AppHub';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Aplikasi · TodoFlow' };

export default async function AppsPage() {
  const uid = await getUid();
  if (!uid) redirect('/login');
  const [user, list, inc, out] = await Promise.all([db.userById(uid), db.listWorkspaces(uid), incomingFor(uid), outgoingFor(uid)]);
  if (!user) redirect('/login');
  const sorted = [...list].sort((a, b) => Number(a.type === 'team') - Number(b.type === 'team') || a.name.localeCompare(b.name, 'id'));
  return <AppHub name={user.name} workspaces={sorted.map(({ id, name, type }) => ({ id, name, type }))} incoming={inc} outgoing={out} />;
}
