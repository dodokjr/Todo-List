// Konfeti ringan di canvas (tanpa paket). Dilewati bila pengguna memilih mengurangi animasi.
export function confetti(n = 70) {
  if (typeof document === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:120';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; document.body.appendChild(c);
  const x = c.getContext('2d'); if (!x) { c.remove(); return; }
  x.scale(dpr, dpr);
  const colors = ['#2f6f5e', '#e07a4f', '#3a9478', '#f0a35e', '#6aa6ff', '#f06292'];
  const ps = Array.from({ length: n }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.55, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 11 - 4,
    s: 5 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, col: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  const step = (t: number) => {
    const a = t - t0; x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) { p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.globalAlpha = Math.max(0, 1 - a / 1800); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.col; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6); x.restore(); }
    if (a < 1800) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
