'use client';
import { useEffect } from 'react';

// Kirim error JavaScript di browser ke dashboard developer (maksimal 5 per kali muat halaman)
export default function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const report = (message: string, stack = '') => {
      if (sent >= 5 || !message) return;
      sent++;
      // hanya path, tanpa query, supaya token di URL tidak ikut terkirim
      fetch('/api/client-error', { method: 'POST', keepalive: true, body: JSON.stringify({ message, stack, path: location.pathname }) }).catch(() => {});
    };
    const onError = (e: ErrorEvent) => report(e.message, e.error?.stack);
    const onReject = (e: PromiseRejectionEvent) => report(String(e.reason?.message || e.reason), e.reason?.stack);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
    };
  }, []);
  return null;
}
