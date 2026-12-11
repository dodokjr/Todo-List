import type { Ev } from './types';
import { calcStreak } from './streak';
import { wibDay, addDays } from './taskx';
// Hidupkan streak lewat kuis. Event di folder pribadi: 'revive' (berhasil, data = JSON hari) dan 'quiz' (percobaan).
export const QUESTIONS = 3, PASS = 2, MAX_TRIES = 3, MAX_MISSED = 3, COOLDOWN_DAYS = 7;

export function revivedDays(evs: Ev[]): string[] {
  return evs.filter((e) => e.type === 'revive').flatMap((e) => { try { const a = JSON.parse(e.data); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } });
}
// Streak yang baru putus dan masih bisa dihidupkan: bolong 1-3 hari berturut, berakhir paling lama 3 hari lalu.
// Tetap berlaku bila pengguna sudah menyelesaikan tugas lagi setelah bolong.
export function findLost(done: string[], frozen: string[], now = Date.now()) {
  const today = wibDay(now);
  const have = new Set([...done.map((t) => wibDay(Date.parse(t))), ...frozen]);
  let d = addDays(today, -1);
  for (let i = 1; i < MAX_MISSED && have.has(d); i++) d = addDays(d, -1);
  const days: string[] = [];
  while (!have.has(d) && days.length <= MAX_MISSED) { days.unshift(d); d = addDays(d, -1); }
  if (!days.length || days.length > MAX_MISSED) return null;
  const current = calcStreak(done, now, frozen).current;
  const streak = calcStreak(done, now, [...frozen, ...days]).current;
  return streak - current >= 2 ? { days, streak } : null; // streak lama minimal 2 hari
}
// Tawaran untuk ditampilkan: null bila tidak ada yang bisa dihidupkan, sedang jeda 7 hari, atau jatah hari ini habis
export function offer(done: string[], evs: Ev[], now = Date.now()) {
  if (evs.some((e) => e.type === 'revive' && now - Date.parse(e.createdAt) < COOLDOWN_DAYS * 864e5)) return null;
  const lost = findLost(done, revivedDays(evs), now); if (!lost) return null;
  const tries = MAX_TRIES - evs.filter((e) => e.type === 'quiz' && wibDay(Date.parse(e.createdAt)) === wibDay(now)).length;
  return tries > 0 ? { ...lost, tries } : null;
}
