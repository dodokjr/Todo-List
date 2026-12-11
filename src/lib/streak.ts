import { wibDay, addDays } from './taskx';
// Hitung rentetan hari (streak) dan ringkasan dari waktu-waktu tugas diselesaikan (ISO). Hari dihitung dalam WIB.
export const DONE_TEXT = 'memindahkan ke "Selesai"';
export type Badge = { id: string; label: string; desc: string; on: boolean; emoji: string };
// frozen: hari (YYYY-MM-DD) yang dihidupkan lewat kuis. Tidak menambah hitungan, hanya tidak memutus streak.
export function calcStreak(isoTimes: string[], now = Date.now(), frozen: string[] = []) {
  const days = new Set(isoTimes.map((t) => wibDay(Date.parse(t))));
  const today = wibDay(now);
  // Libur otomatis (streak freeze): satu hari kosong boleh dilewati bila sudah ada >= 6 hari aktif sejak libur terakhir.
  // Hari libur tidak menambah hitungan streak, hanya tidak memutusnya.
  const ice = new Set(frozen.filter((d) => !days.has(d)));
  const gap = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5) - [...ice].filter((d) => d > a && d < b).length;
  const sorted = [...days].sort(); let best = 0; let run = 0; let since = 0; let prev = '';
  for (const x of sorted) {
    const g = prev ? gap(prev, x) : 0;
    if (!prev || (g !== 1 && !(g === 2 && since >= 6))) { run = 1; since = 1; }
    else if (g === 1) { run++; since++; }
    else { run++; since = 1; } // g === 2: satu hari libur terpakai
    best = Math.max(best, run); prev = x;
  }
  const lag = prev ? gap(prev, today) : 99; // hari sejak aktivitas terakhir
  const cur = prev && (lag <= 1 || (lag === 2 && since >= 6)) ? run : 0;
  const wkStart = addDays(today, -6);
  const week = isoTimes.filter((t) => wibDay(Date.parse(t)) >= wkStart).length;
  const todayN = isoTimes.filter((t) => wibDay(Date.parse(t)) === today).length;
  const total = isoTimes.length;
  const last14 = Array.from({ length: 14 }, (_, i) => { const k = addDays(today, i - 13); return { day: k, n: isoTimes.filter((t) => wibDay(Date.parse(t)) === k).length, revived: ice.has(k) }; });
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
