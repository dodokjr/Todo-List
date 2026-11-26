import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import ProfileSettings from '@/components/ProfileSettings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pengaturan profil · TodoFlow' };

export default async function SettingsPage() {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list] = await Promise.all([db.userById(uid), db.listWorkspaces(uid)]);
  if (!user) redirect('/login');

  return (
    <ProfileSettings
      name={user.name}
      email={(user as { email?: string }).email}
      workspaces={list.map(({ id, name, type }) => ({ id, name, type }))}
    />
  );
}