// Seperti setInterval, tetapi timer dihentikan saat tab disembunyikan (hemat baterai, kuota, dan baca database).
// Saat tab kembali dilihat, fn dijalankan sekali bila sudah terlewat minimal satu putaran, lalu timer lanjut.
// Mengembalikan fungsi pembersih (cocok untuk `return everyVisible(...)` di dalam useEffect).
export function everyVisible(fn: () => void, ms: number) {
  if (typeof document === 'undefined') return () => {}; // aman bila terpanggil di server

  let t: ReturnType<typeof setInterval> | undefined;
  let hiddenAt = 0;

  const stop = () => {
    if (t !== undefined) {
      clearInterval(t);
      t = undefined;
    }
  };
  const start = () => {
    stop();
    t = setInterval(fn, ms);
  };
  const onVis = () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      stop();
    } else {
      if (hiddenAt && Date.now() - hiddenAt >= ms) fn();
      hiddenAt = 0;
      start();
    }
  };

  if (document.hidden) hiddenAt = Date.now();
  else start();
  document.addEventListener('visibilitychange', onVis);

  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVis);
  };
}