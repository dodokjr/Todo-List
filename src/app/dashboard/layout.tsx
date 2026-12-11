import { redirect } from 'next/navigation';
import UserBadge from '@/components/UserBadge';
import { getUid } from '@/lib/auth';
import { getUser, myWorkspaces } from '@/lib/cached';
import BottomBar from '@/components/BottomBar';
import AlertCenter from '@/components/AlertCenter';
import Logo from '@/components/Logo';
import { incomingFor } from '@/lib/requests';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list, inc] = await Promise.all([getUser(uid), myWorkspaces(uid), incomingFor(uid)]);
  if (!user) redirect('/login');

  return (
    <div className="min-h-screen">
      {/* Header dengan logo (tidak menempel, supaya tidak bertabrakan dengan toolbar sticky di halaman) */}
      <header className="border-b border-ink/10 bg-paper/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Logo href="/dashboard" />
          <span className="hidden max-w-[50%] truncate text-sm text-ink/60 sm:block">{user.name}<UserBadge uid="me" /></span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 pb-32 md:p-8 md:pb-32">{children}</main>
      <AlertCenter name={user.name} uid={uid} />
      <BottomBar uid={uid} pending={inc.length} name={user.name} list={list.map(({ id, name, type }) => ({ id, name, type }))} />
    </div>
  );
}