import type { ReactNode } from 'react';

// Primitif UI bersama untuk seluruh dashboard developer: satu bahasa visual, satu tempat untuk mengubahnya.

export const surface = 'rounded-2xl border border-ink/[0.08] bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)]';
export const ghost = 'inline-flex items-center justify-center gap-2 rounded-xl border border-ink/10 bg-card px-3.5 py-2 text-sm font-medium transition hover:bg-ink/5 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40';
export const danger = 'inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/5 px-3.5 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-500/10 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 dark:text-rose-400';
export const iconBtn = 'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/40 transition hover:bg-rose-500/10 hover:text-rose-500';

export type Tone = 'ok' | 'warn' | 'bad' | 'mute' | 'info';
export const TONE: Record<Tone, string> = {
  ok: 'bg-moss/15 text-moss',
  warn: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  bad: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  mute: 'bg-ink/[0.06] text-ink/55',
  info: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
};

export function Card({ title, hint, aside, children, className = '', pad = true, label }: { title?: ReactNode; hint?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; pad?: boolean; label?: string }) {
  return (
    <section aria-label={label} className={`${surface} ${pad ? 'p-5' : ''} ${className}`}>
      {(title || aside) && (
        <header className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="mr-auto min-w-0">
            {title && <h2 className="font-semibold leading-tight">{title}</h2>}
            {hint && <p className="mt-0.5 text-xs text-ink/50">{hint}</p>}
          </div>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function Pill({ tone = 'mute', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[tone]} ${className}`}>{children}</span>;
}

export function IconChip({ tone = 'ok', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${TONE[tone]}`}>{children}</span>;
}

export function Stat({ label, value, sub, icon, tone = 'ok', warn, onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: Tone; warn?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-ink/55">{label}</p>
        {icon && <IconChip tone={warn ? 'bad' : tone}>{icon}</IconChip>}
      </div>
      <p className={`mt-2 font-display text-[1.7rem] font-semibold leading-none tabular-nums ${warn ? 'text-rose-500' : ''}`}>{value}</p>
      {sub && <p className="mt-2 text-xs text-ink/45">{sub}</p>}
    </>
  );
  const cls = `${surface} block w-full p-4 text-left`;
  return onClick
    ? <button onClick={onClick} className={`${cls} transition hover:border-moss/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss`}>{body}</button>
    : <div className={cls}>{body}</div>;
}

// Batang kemajuan: hijau → kuning (70%) → merah (90%)
export function Meter({ label, used, limit, unit = '', fmt }: { label: string; used: number; limit: number; unit?: string; fmt?: (n: number) => string }) {
  const f = fmt || ((n: number) => n.toLocaleString('id-ID'));
  const p = limit ? Math.min(100, (used / limit) * 100) : 0;
  const c = p >= 90 ? 'bg-rose-500' : p >= 70 ? 'bg-amber-500' : 'bg-moss';
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
        <span className="text-ink/65">{label}</span>
        <span className="tabular-nums text-ink/55"><b className="font-semibold text-ink">{p.toFixed(p < 10 ? 1 : 0)}%</b> · {f(used)}{unit} / {f(limit)}{unit}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-ink/[0.08]" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${c} transition-all duration-700`} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

// Cincin ukur: persentase di tengah, warna mengikuti kelas teks (currentColor)
export function Ring({ pct, size = 112, stroke = 10, className = '', children }: { pct: number; size?: number; stroke?: number; className?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const v = Math.max(0, Math.min(100, pct));
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-ink">{children}</div>
    </div>
  );
}

export function Empty({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-ink/45">
      {icon && <span className="grid h-10 w-10 place-items-center rounded-full bg-ink/[0.05] text-lg text-ink/40">{icon}</span>}
      {children}
    </div>
  );
}

export function Loading({ children = 'Memuat data…' }: { children?: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-3 py-24 text-sm text-ink/50" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/15 border-t-moss" />{children}
    </div>
  );
}

export function Avatar({ name, size = 'h-10 w-10', className = '' }: { name: string; size?: string; className?: string }) {
  return <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br from-moss/25 to-moss/10 font-semibold text-moss ${className}`}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>;
}

export const field = 'block text-sm';
export const fieldLabel = 'mb-1.5 block text-[13px] font-medium text-ink/70';