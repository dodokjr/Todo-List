import Link from 'next/link';
import { FiArrowLeft, FiMessageCircle } from 'react-icons/fi';
import { getUid } from '@/lib/auth';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import DocsContent, { parseDocs } from '@/components/DocsContent';
import { PANDUAN } from '@/content/panduan';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Panduan · TodoFlow', description: 'Tutorial memakai TodoFlow langkah demi langkah.' };

const ghost = 'rounded-xl px-3.5 py-2 text-sm transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss';

export default async function Docs() {
  const uid = await getUid();
  const all = parseDocs(PANDUAN);
  const title = all.find((b) => b.t === 'h1');
  const meta = all.find((b) => b.t === 'p' && b.text.startsWith('Terakhir diperbarui'));
  const body = all.filter((b) => b !== title && b !== meta);
  const toc = body.filter((b) => b.t === 'h2') as { t: 'h2'; text: string; id: string }[];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 px-3 pt-3">
        <div className="mx-auto flex max-w-6xl items-center gap-2 rounded-2xl border border-ink/10 bg-paper/75 px-3 py-2 backdrop-blur-md">
          <Logo />
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <Link href="/" className={`hidden sm:inline-flex items-center gap-1.5 ${ghost}`}><FiArrowLeft />Beranda</Link>
            <ThemeToggle />
            {!uid && <Link href="/login" className={ghost}>Masuk</Link>}
            <Link
              href={uid ? '/dashboard' : '/register'}
              className="rounded-xl bg-ink px-4 py-2 font-medium text-paper transition hover:bg-moss focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
            >
              {uid ? 'Buka dashboard' : 'Daftar'}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-24 pt-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16 lg:pt-16">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <details className="rounded-xl border border-ink/10 lg:hidden">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Daftar isi</summary>
            <ul className="space-y-1 px-4 pb-3 text-sm">
              {toc.map((h) => (
                <li key={h.id}><a href={`#${h.id}`} className="block py-1 text-ink/70 hover:text-moss">{h.text}</a></li>
              ))}
            </ul>
          </details>
          <nav aria-label="Daftar isi" className="hidden lg:block">
            <p className="mb-3 text-sm font-medium">Di halaman ini</p>
            <ul className="space-y-1 border-l border-ink/10 text-sm">
              {toc.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-ink/65 transition hover:border-moss hover:text-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss">
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="min-w-0">
          <h1 className="max-w-[20ch] font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
            {title && title.t === 'h1' ? title.text.replace(/\s*\(.*\)\s*$/, '') : 'Panduan'}
          </h1>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-ink/70">
            Tutorial langkah demi langkah, dari membuat akun sampai bekerja bersama tim.
          </p>
          {meta && meta.t === 'p' && <p className="mt-2 text-sm text-ink/50">{meta.text}</p>}
          <div className="mt-10"><DocsContent blocks={body} /></div>
          <aside className="mt-16 rounded-2xl border border-ink/10 bg-card p-6">
            <h2 className="font-display text-xl font-semibold">Masih ada yang bingung?</h2>
            <p className="mt-1.5 max-w-[56ch] text-sm leading-relaxed text-ink/65">Tanya, laporkan bug, atau beri saran langsung ke developer lewat chat. Kontak Developer sudah ada di daftar chat-mu.</p>
            <Link
              href={uid ? '/dashboard/chat?c=dev' : `/login?next=${encodeURIComponent('/dashboard/chat?c=dev')}`}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-paper transition hover:bg-moss focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30"
            >
              <FiMessageCircle />Hubungi developer
            </Link>
          </aside>
        </article>
      </main>
    </div>
  );
}
