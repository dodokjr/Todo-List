// Sisi browser untuk Web Push. Kunci publik VAPID diambil dari /api/push (tidak perlu NEXT_PUBLIC_*).
export type PushState = 'unsupported' | 'unavailable' | 'denied' | 'off' | 'on';
export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const keyBytes = (s: string) => { const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
async function registration(): Promise<ServiceWorkerRegistration> {
  const r = await navigator.serviceWorker.getRegistration(); if (r) return r;
  await navigator.serviceWorker.register('/sw.js'); return navigator.serviceWorker.ready;
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const info = await fetch('/api/push').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!info?.enabled) return 'unavailable'; // server belum diberi kunci VAPID
  if (Notification.permission === 'denied') return 'denied';
  const sub = await (await registration()).pushManager.getSubscription().catch(() => null);
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: 'Browser ini tidak mendukung push.' };
  const info = await fetch('/api/push').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!info?.enabled || !info.key) return { ok: false, error: 'Push belum diaktifkan di server.' };
  if ((await Notification.requestPermission()) !== 'granted') return { ok: false, error: 'Izin notifikasi ditolak. Aktifkan lewat pengaturan situs di browser.' };
  try {
    const reg = await registration();
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(info.key) as unknown as BufferSource }));
    const r = await fetch('/api/push', { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON() }) });
    if (!r.ok) { await sub.unsubscribe().catch(() => {}); return { ok: false, error: (await r.json().catch(() => ({}))).error || 'Gagal mendaftarkan perangkat.' }; }
    return { ok: true };
  } catch { return { ok: false, error: 'Gagal mengaktifkan push di perangkat ini.' }; }
}
// Lepas perangkat ini di server lalu di browser. Dipanggil saat dimatikan dan sebelum logout (agar perangkat bersama tidak menerima notifikasi akun lain).
export async function disablePush() {
  try {
    if (!pushSupported()) return;
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (!sub) return;
    await fetch('/api/push', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch {}
}
