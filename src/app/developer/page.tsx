import { redirect } from 'next/navigation';
import DevDashboard from '@/components/DevDashboard';
import { isDev } from '@/lib/dev';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Developer · TodoFlow', robots: { index: false, follow: false } };
export default async function Page() {
  if (!(await isDev())) redirect('/developer/login');
  return <DevDashboard />;
}
