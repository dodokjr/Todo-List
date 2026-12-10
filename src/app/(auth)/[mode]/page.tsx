import { notFound, redirect } from 'next/navigation';
import AuthForm from '@/components/AuthForm';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Page({ params, searchParams }: { params: { mode: string }; searchParams: { token?: string; email?: string; next?: string; from?: string } }) {
  if (!['login', 'register', 'forgot-password', 'reset-password'].includes(params.mode)) notFound();

  // Sudah masuk: halaman masuk, daftar, dan lupa password tidak bisa dibuka.
  // reset-password tetap terbuka karena pengguna belum masuk saat memasukkan OTP.
  if (params.mode !== 'reset-password') {
    const uid = await getUid();
    // dicek ke database juga: akun yang sudah dihapus tidak boleh terjebak redirect bolak-balik
    if (uid && (await db.userById(uid).catch(() => null))) {
      const next = searchParams.next;
      redirect(next && /^\/(?!\/)[\w\-./%?=&]*$/.test(next) ? next : '/dashboard');
    }
  }

  return <AuthForm mode={params.mode} token={searchParams.token} email={searchParams.email} next={searchParams.next} from={searchParams.from} />;
}
