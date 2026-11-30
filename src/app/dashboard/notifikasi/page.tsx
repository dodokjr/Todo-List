import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import NotificationsPage from '@/components/NotificationsPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifikasi · TodoFlow' };

export default async function Page() {
  const uid = await getUid();
  if (!uid) redirect('/login');
  return <NotificationsPage uid={uid} />;
}
