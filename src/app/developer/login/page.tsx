import { redirect } from 'next/navigation';
import DevLogin from '@/components/DevLogin';
import { devEnabled, isDev } from '@/lib/dev';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Masuk Developer · TodoFlow', robots: { index: false, follow: false } };
export default async function Page() {
  if (await isDev()) redirect('/developer');
  return <DevLogin enabled={devEnabled()} />;
}
