// Pembantu murni untuk fitur tugas: label, tautan, subtugas, mention. Aman di server maupun client.
export type Link = { t: string; u: string };
export type Item = { i: string; t: string; d: boolean; a?: string; u?: string }; // a = penanggung jawab subtugas, u = tenggat subtugas (YYYY-MM-DD)

export const parseLabels = (s?: string): string[] => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
export const cleanLabels = (v: unknown): string => {
  const raw = Array.isArray(v) ? v.map(String) : String(v ?? '').split(',');
  const out: string[] = [];
  for (const x of raw) { const l = x.replace(/[,\n]/g, ' ').trim().slice(0, 20); if (l && !out.some((o) => o.toLowerCase() === l.toLowerCase())) out.push(l); }
  return out.slice(0, 6).join(',');
};
export const parseLinks = (s?: string): Link[] => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a.filter((x) => x && typeof x.u === 'string') : []; } catch { return []; } };
export const cleanLinks = (v: unknown): string => {
  let a: any[] = []; try { a = typeof v === 'string' ? JSON.parse(v || '[]') : Array.isArray(v) ? v : []; } catch {}
  const out: Link[] = [];
  for (const x of a) {
    const u = String(x?.u || '').trim().slice(0, 500);
    if (!/^https?:\/\/[^\s]+$/i.test(u)) continue;
    out.push({ t: String(x?.t || '').trim().slice(0, 60), u });
  }
  return JSON.stringify(out.slice(0, 10));
};
export const parseItems = (s?: string): Item[] => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export const REMIND_OPTS = [
  { value: '', label: 'Pengingat bawaan (hari H & besok)' },
  { value: '0', label: 'Pada hari tenggat' },
  { value: '1', label: '1 hari sebelumnya' },
  { value: '2', label: '2 hari sebelumnya' },
  { value: '3', label: '3 hari sebelumnya' },
  { value: '7', label: '1 minggu sebelumnya' },
];

// Warna label stabil: dari hash nama
const TONES = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300', 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-pink-500/15 text-pink-700 dark:text-pink-300', 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-teal-500/15 text-teal-700 dark:text-teal-300', 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300', 'bg-lime-500/15 text-lime-700 dark:text-lime-300',
];
export const labelTone = (l: string) => { let h = 0; for (const c of l.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return TONES[h % TONES.length]; };

// ---- Mention (@nama) ----
type Mem = { userId: string; name: string };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Nama lengkap diutamakan, lalu kata pertama nama. "@" harus di awal kata dan diakhiri batas kata.
export function mentionRegex(ms: Mem[]): RegExp | null {
  const names = new Set<string>();
  for (const m of ms) { const n = m.name.trim(); if (!n) continue; names.add(n); const f = n.split(/\s+/)[0]; if (f.length >= 2) names.add(f); }
  if (!names.size) return null;
  const alt = [...names].sort((a, b) => b.length - a.length).map(esc).join('|');
  return new RegExp(`(^|[\\s(])@(${alt})(?![\\p{L}\\p{N}_])`, 'giu');
}
export function mentionedIds(text: string, ms: Mem[]): string[] {
  const re = mentionRegex(ms); if (!re) return [];
  const hit = new Set<string>(); let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = m[2].toLowerCase();
    const full = ms.filter((x) => x.name.trim().toLowerCase() === n);
    const list = full.length ? full : ms.filter((x) => x.name.trim().split(/\s+/)[0].toLowerCase() === n);
    list.forEach((x) => hit.add(x.userId));
  }
  return [...hit];
}
// Potong teks jadi bagian biasa & bagian mention untuk ditampilkan
export function splitMentions(text: string, ms: Mem[]): { s: string; m: boolean }[] {
  const re = mentionRegex(ms); if (!re) return [{ s: text, m: false }];
  const out: { s: string; m: boolean }[] = []; let last = 0; let x: RegExpExecArray | null;
  while ((x = re.exec(text))) {
    const start = x.index + x[1].length;
    if (start > last) out.push({ s: text.slice(last, start), m: false });
    out.push({ s: '@' + x[2], m: true }); last = start + 1 + x[2].length;
  }
  if (last < text.length) out.push({ s: text.slice(last), m: false });
  return out;
}

export const WIB = 7 * 3600000;
export const wibDay = (ms = Date.now()) => new Date(ms + WIB).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
