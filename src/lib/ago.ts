// "5 menit lalu", "kemarin", dst. (bahasa Indonesia)
export function ago(iso: string, now = Date.now()): string {
  const t = Date.parse(iso); if (!t) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'baru saja';
  const m = Math.round(s / 60); if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60); if (h < 24) return `${h} jam lalu`;
  const d = Math.round(h / 24); if (d === 1) return 'kemarin';
  if (d < 7) return `${d} hari lalu`;
  return new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
