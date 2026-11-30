// Seperti setInterval, tetapi berhenti saat tab disembunyikan (hemat baterai, kuota, dan baca database)
// dan langsung menjalankan fn sekali ketika tab kembali dilihat setelah terlewat satu putaran.
export function everyVisible(fn: () => void, ms: number) {
  let t: any = null; let missed = false;
  const tick = () => { if (document.hidden) { missed = true; return; } fn(); };
  const onVis = () => { if (!document.hidden && missed) { missed = false; fn(); } };
  t = setInterval(tick, ms);
  document.addEventListener('visibilitychange', onVis);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
}
