// Format catatan pembaruan. Satu perubahan per baris: "tipe|teks". Aman dipakai di client maupun server.
export type ChangeType = 'baru' | 'perbaikan' | 'ubah';
export type Change = { type: ChangeType; text: string };
export const CHANGE_META: Record<ChangeType, { label: string; tone: string }> = {
  baru: { label: 'Baru', tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  perbaikan: { label: 'Perbaikan', tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  ubah: { label: 'Peningkatan', tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-400' },
};
export const CHANGE_TYPES = Object.keys(CHANGE_META) as ChangeType[];
export const parseChanges = (s: string): Change[] => String(s || '').split('\n').map((l) => {
  const i = l.indexOf('|'); const t = l.slice(0, i) as ChangeType;
  return i > 0 && CHANGE_META[t] ? { type: t, text: l.slice(i + 1).trim() } : { type: 'ubah' as ChangeType, text: l.trim() };
}).filter((c) => c.text);
export const formatChanges = (c: Change[]) => c.map((x) => `${x.type}|${x.text.replace(/[\n|]/g, ' ').trim()}`).join('\n');
// Naikkan angka terakhir versi ("1.4.2" -> "1.4.3") sebagai saran versi berikutnya
export const bumpVersion = (v?: string) => { const m = String(v || '').match(/^(.*?)(\d+)$/); return m ? `${m[1]}${Number(m[2]) + 1}` : '1.0.0'; };
export type UpdateRow = { id: string; version: string; title: string; items: string; createdAt: string };
