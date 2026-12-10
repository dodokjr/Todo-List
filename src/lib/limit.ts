const g = globalThis as any;
const m: Map<string, { n: number; t: number }> = g.__rl || (g.__rl = new Map());
// true bila sudah melewati batas percobaan dalam jendela waktu
export function limited(key: string, max = 10, win = 900000) {
  const now = Date.now(); const e = m.get(key);
  // Sapu entri kedaluwarsa paling sering tiap 30 detik (bukan di setiap panggilan), dan batasi keras 5000 kunci
  if (m.size > 1000 && now - (g.__rls || 0) > 30000) { g.__rls = now; for (const [k, v] of m) if (v.t < now) m.delete(k); }
  if (m.size > 5000) for (const k of m.keys()) { m.delete(k); if (m.size <= 4000) break; } // urutan Map = terlama dulu
  if (!e || e.t < now) { m.set(key, { n: 1, t: now + win }); return false; }
  return ++e.n > max;
}
