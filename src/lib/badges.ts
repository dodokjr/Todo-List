import { nanoid } from 'nanoid';
import { db } from './db';
// Tanda di samping nama, diberikan Developer. Disimpan sebagai baris alerts (kind='badge', target=userId),
// seperti langganan push, jadi tidak perlu kolom/koleksi baru. Satu pengguna = satu tanda.
import { PRESETS, type Mark } from './badgelist';
export { PRESETS, type Mark };
const rows = async () => (await db.listAlerts()).filter((a) => a.kind === 'badge');

export async function allMarks(): Promise<Map<string, Mark>> {
  const out = new Map<string, Mark>();
  for (const a of await rows()) { // terbaru dulu
    if (out.has(a.target)) continue;
    try { out.set(a.target, PRESETS[a.title] || (JSON.parse(a.message) as Mark)); } catch {}
  }
  return out;
}
export async function clearMark(uid: string) {
  for (const a of await rows()) if (a.target === uid) await db.deleteAlert(a.id);
}
export async function setMark(uid: string, m: Mark) {
  await clearMark(uid);
  await db.addAlert({ id: nanoid(), kind: 'badge', title: m.type, message: JSON.stringify(m), target: uid, daily: '', createdAt: new Date().toISOString(), expiresAt: '' });
}
// Tanda buatan sendiri: tepat satu emoji + nama singkat
export function customMark(emoji: unknown, label: unknown): Mark | null {
  const e = String(emoji || '').trim(); const l = String(label || '').trim().slice(0, 30);
  const one = e.length <= 16 && /\p{Extended_Pictographic}/u.test(e) && [...new (Intl as any).Segmenter().segment(e)].length === 1;
  return one && l ? { type: 'custom', emoji: e, label: l } : null;
}
