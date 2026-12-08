// Status kesehatan trafik (aman dipakai di client): persen permintaan sukses (bukan 5xx) -> warna.
// Hijau > 50%, kuning 25-50% (peringatan), merah < 25% (error), abu-abu 0% (down).
export type Level = 'up' | 'warn' | 'error' | 'down';
export const rate = (req: number, err: number) => (req > 0 ? Math.round(((req - err) / req) * 1000) / 10 : 100);
export function level(pct: number): Level {
  if (pct <= 0) return 'down';
  if (pct < 25) return 'error';
  if (pct < 50) return 'warn';
  return 'up';
}
export const LV: Record<Level, { label: string; bar: string; badge: string; dot: string }> = {
  up: { label: 'Up', bar: 'bg-moss', badge: 'bg-moss/15 text-moss', dot: 'bg-moss' },
  warn: { label: 'Warning', bar: 'bg-amber-500', badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  error: { label: 'Error', bar: 'bg-rose-500', badge: 'bg-rose-500/15 text-rose-500', dot: 'bg-rose-500' },
  down: { label: 'Down', bar: 'bg-ink/40', badge: 'bg-ink/15 text-ink/70', dot: 'bg-ink/40' },
};
