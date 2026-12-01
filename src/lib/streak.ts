import { wibDay, addDays } from './taskx';
// Hitung rentetan hari (streak) dan ringkasan dari waktu-waktu tugas diselesaikan (ISO). Hari dihitung dalam WIB.
export const DONE_TEXT = 'memindahkan ke "Selesai"';
export type Badge = { id: string; label: string; desc: string; on: boolean; emoji: string };
export function calcStreak(isoTimes: string[], now = Date.now()) {
  const days = new Set(isoTimes.map((t) => wibDay(Date.parse(t))));
  const today = wibDay(now);
  // Streak aktif: berlanjut bila hari ini atau kemarin ada tugas selesai
  let cur = 0; let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) { cur++; d = addDays(d, -1); }
  const sorted = [...days].sort(); let best = 0; let run = 0; let prev = '';
  for (const x of sorted) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  const wkStart = addDays(today, -6);
  const week = isoTimes.filter((t) => wibDay(Date.parse(t)) >= wkStart).length;
  const todayN = isoTimes.filter((t) => wibDay(Date.parse(t)) === today).length;
  const total = isoTimes.length;
  const last14 = Array.from({ length: 14 }, (_, i) => { const k = addDays(today, i - 13); return { day: k, n: isoTimes.filter((t) => wibDay(Date.parse(t)) === k).length }; });
  const badges: Badge[] = [
    { id: 'first', emoji: '🌱', label: 'Langkah pertama', desc: 'Selesaikan 1 tugas', on: total >= 1 },
    { id: 'ten', emoji: '✅', label: '10 tugas', desc: 'Selesaikan 10 tugas', on: total >= 10 },
    { id: 'fifty', emoji: '🏆', label: '50 tugas', desc: 'Selesaikan 50 tugas', on: total >= 50 },
    { id: 'wk10', emoji: '⚡', label: 'Minggu produktif', desc: '10 tugas dalam 7 hari', on: week >= 10 },
    { id: 's3', emoji: '🔥', label: 'Api kecil', desc: 'Streak 3 hari', on: best >= 3 },
    { id: 's7', emoji: '🌋', label: 'Konsisten', desc: 'Streak 7 hari', on: best >= 7 },
    { id: 's30', emoji: '💎', label: 'Legenda', desc: 'Streak 30 hari', on: best >= 30 },
  ];
  return { current: cur, best, week, today: todayN, total, last14, badges };
}
