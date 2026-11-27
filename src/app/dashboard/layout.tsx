import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import BottomBar from '@/components/BottomBar';
import PresenceBeacon from '@/components/PresenceBeacon';
import AlertCenter from '@/components/AlertCenter';
import { incomingFor } from '@/lib/requests';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list, inc] = await Promise.all([db.userById(uid), db.listWorkspaces(uid), incomingFor(uid)]);
  if (!user) redirect('/login');

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl p-4 pb-32 md:p-8 md:pb-32">{children}</main>
      <PresenceBeacon />
      <AlertCenter name={user.name} />
      <BottomBar uid={uid} pending={inc.length} name={user.name} list={list.map(({ id, name, type }) => ({ id, name, type }))} />
    </div>
  );
}