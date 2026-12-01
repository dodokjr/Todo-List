import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import AiChat from './AiChat';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const uid = await getUid();
  if (!uid) redirect('/login');
  const [user, list] = await Promise.all([db.userById(uid), db.listWorkspaces(uid)]);
  if (!user) redirect('/login');
  return <AiChat uid={uid} name={user.name} folders={list.map(({ id, name, type }) => ({ id, name, type }))} />;
}
