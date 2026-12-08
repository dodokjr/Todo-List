import { FiPackage } from 'react-icons/fi';
import { ago } from '@/lib/ago';
import { CHANGE_META, parseChanges, type UpdateRow } from '@/lib/releases';

// Kartu catatan pembaruan: versi, judul, waktu, dan daftar yang diperbarui (Baru / Perbaikan / Peningkatan)
export default function ReleaseCard({ u, isNew, action }: { u: Pick<UpdateRow, 'version' | 'title' | 'items' | 'createdAt'>; isNew?: boolean; action?: React.ReactNode }) {
  const items = parseChanges(u.items);
  return (
    <article className={`relative overflow-hidden rounded-2xl border p-4 pl-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-5 sm:pl-6 ${isNew ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/[0.08] to-card' : 'border-ink/[0.08] bg-card'}`}>
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${isNew ? 'bg-emerald-500' : 'bg-violet-500/50'}`} />
      <header className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400"><FiPackage size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-paper">v{u.version.replace(/^v/i, '')}</span>
            {isNew && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-white">Baru</span>}
            <span className="text-xs text-ink/45">{u.createdAt ? ago(u.createdAt) : 'Pratinjau'}</span>
          </div>
          <h3 className="mt-1.5 break-words text-base font-semibold leading-snug">{u.title}</h3>
        </div>
        {action}
      </header>
      <ul className="mt-4 space-y-2.5">
        {items.map((c, i) => (
          <li key={i} className="flex items-start gap-3 text-sm">
            <span className={`mt-px w-[4.75rem] shrink-0 rounded-md px-1.5 py-0.5 text-center text-[11px] font-semibold ${CHANGE_META[c.type].tone}`}>{CHANGE_META[c.type].label}</span>
            <span className="min-w-0 break-words leading-relaxed text-ink/80">{c.text}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}