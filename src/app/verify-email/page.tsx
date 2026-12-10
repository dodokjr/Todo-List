import VerifyEmail from '@/components/VerifyEmail';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Aktivasi email · TodoFlow', robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { token?: string } }) {
  return <VerifyEmail token={searchParams.token} />;
}
