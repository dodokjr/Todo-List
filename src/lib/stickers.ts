// Stiker & emoji untuk chat (grup dan pribadi). Stiker disimpan sebagai teks "[[stk:<url>]]" di kolom text
// (tanpa mengubah skema database), mirip penanda GONE di chat pribadi.
const HOSTS = /^https:\/\/(media\d*\.giphy\.com|i\.giphy\.com|media\.tenor\.com|fonts\.gstatic\.com)\//;
const RX = /^\[\[stk:(https:\/\/[^\s\]]{1,400})\]\]$/;
export const stickerText = (url: string) => `[[stk:${url}]]`;
// URL stiker bila teks adalah stiker yang valid (host harus dari daftar putih), selain itu null
export const stickerOf = (text: string): string | null => { const m = RX.exec(text || ''); return m && HOSTS.test(m[1]) ? m[1] : null; };
// Teks ringkas untuk daftar percakapan, notifikasi, dan push
export const preview = (text: string) => (stickerOf(text) ? '🖼️ Stiker' : text);

// Reaksi: emoji apa saja (satu glif emoji, termasuk ZWJ/skin tone), maksimal 12 jenis per pesan
export const validReaction = (e: unknown): e is string => typeof e === 'string' && e.length > 0 && e.length <= 16 && /^\p{Extended_Pictographic}/u.test(e) && !/[<>\s]/.test(e);
export const MAX_REACTS = 12;
export type Reacts = Record<string, string[]>;
export const parseReacts = (s?: string): Reacts => { try { const o = JSON.parse(s || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
// Balik reaksi pengguna u pada emoji e; mengembalikan null bila batas jenis emoji terlampaui
export function toggleReact(r: Reacts, e: string, u: string): Reacts | null {
  const o: Reacts = { ...r }; const set = new Set(o[e] || []);
  if (set.has(u)) set.delete(u); else { if (!o[e] && Object.keys(o).length >= MAX_REACTS) return null; set.add(u); }
  if (set.size) o[e] = [...set]; else delete o[e];
  return o;
}
