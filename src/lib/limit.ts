const g = globalThis as any;
const m: Map<string, { n: number; t: number }> = g.__rl || (g.__rl = new Map());
// true bila sudah melewati batas percobaan dalam jendela waktu
export function limited(key: string, max = 10, win = 900000) {
  const now = Date.now(); const e = m.get(key);
  if (m.size > 1000) for (const [k, v] of m) if (v.t < now) m.delete(k); // buang entri kedaluwarsa agar memori tidak membengkak
  if (!e || e.t < now) { m.set(key, { n: 1, t: now + win }); return false; }
  return ++e.n > max;
}
