import Link from 'next/link';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import JoinClient from '@/components/JoinClient';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Undangan tim · TodoFlow' };
// Tautan undangan: /join/<ID tim>. Belum login → diarahkan masuk/daftar lalu kembali ke sini; sudah login → langsung bergabung.
export default async function Page({ params }: { params: { code: string } }) {
  const code = decodeURIComponent(params.code).trim().toUpperCase().slice(0, 16);
  const [uid, w] = await Promise.all([getUid(), db.workspaceByCode(code)]);
  const ok = !!w && w.type === 'team';
  const next = encodeURIComponent(`/join/${code}`);
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="a-rise w-full max-w-sm space-y-5 rounded-3xl border border-ink/10 bg-card p-7 text-center shadow-xl">
        {ok ? (
          <>
            <p className="text-xs uppercase tracking-widest text-ink/50">Undangan tim</p>
            <h1 className="font-display text-2xl font-semibold tracking-tight">{w!.name}</h1>
            {w!.description && <p className="text-sm text-ink/60">{w!.description}</p>}
            {uid ? <JoinClient code={code} /> : (
              <div className="space-y-2.5">
                <p className="text-sm text-ink/60">Masuk atau daftar dulu untuk bergabung.</p>
                <Link href={`/login?next=${next}`} className="block rounded-xl bg-moss px-4 py-3 text-sm font-medium text-white shadow-md shadow-moss/20 transition hover:brightness-110 active:scale-95">Masuk</Link>
                <Link href={`/register?next=${next}`} className="block rounded-xl border border-ink/15 px-4 py-3 text-sm font-medium transition hover:bg-ink/5 active:scale-95">Daftar akun baru</Link>
              </div>
            )}
          </>
        ) : (
          <>
            <h1 className="font-display text-xl font-semibold">Undangan tidak berlaku</h1>
            <p className="text-sm text-ink/60">Tautan ini salah atau ID tim sudah diganti admin. Minta tautan baru ke admin tim.</p>
            <Link href="/dashboard" className="inline-block rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white">Ke Beranda</Link>
          </>
        )}
      </div>
    </main>
  );
}
