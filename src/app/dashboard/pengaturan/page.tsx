import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { getUser, myWorkspaces } from '@/lib/cached';
import ProfileSettings from '@/components/ProfileSettings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pengaturan profil · TodoFlow' };

export default async function SettingsPage() {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list] = await Promise.all([getUser(uid), myWorkspaces(uid)]);
  if (!user) redirect('/login');

  return (
    <ProfileSettings
      name={user.name}
      email={(user as { email?: string }).email}
      pendingEmail={user.pendingEmail && Number(user.emailExp) > Date.now() ? user.pendingEmail : undefined}
      workspaces={list.map(({ id, name, type }) => ({ id, name, type }))}
    />
  );
}