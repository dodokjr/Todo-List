import { disablePush } from './pushclient';
// Dipakai di browser: keluar dan bersihkan semua sisa data situs ini.
const CHANNEL = 'sesi';

export async function clearClientData() {
  const quiet = async (f: () => unknown) => { try { await f(); } catch {} };
  await quiet(() => localStorage.clear());
  await quiet(() => sessionStorage.clear());
  await quiet(async () => Promise.all((await caches.keys()).map((k) => caches.delete(k))));
  await quiet(async () => (await indexedDB.databases()).forEach((d) => d.name && indexedDB.deleteDatabase(d.name)));
  await quiet(async () => {
    for (const reg of await navigator.serviceWorker.getRegistrations()) {
      (await reg.getNotifications()).forEach((n) => n.close());
      await (await reg.pushManager?.getSubscription())?.unsubscribe();
      await reg.unregister();
    }
  });
}

// Muat ulang penuh: koneksi real-time, musik, dan data di memori ikut terbuang
export async function leave() {
  await clearClientData();
  window.location.replace('/login');
}

/** Mengembalikan false bila server gagal (pengguna tetap di halaman). */
export async function logoutAll() {
  await disablePush(); // lepas langganan push perangkat ini selagi sesi masih berlaku
  const res = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
  if (!res?.ok) return false;
  try { new BroadcastChannel(CHANNEL).postMessage('logout'); } catch {} // beri tahu tab lain
  await leave();
  return true;
}

/** Keluar otomatis bila logout terjadi di tab lain atau di perangkat lain. Mengembalikan fungsi pembersih. */
export function watchSession() {
  let left = false;
  const out = () => { if (!left) { left = true; void leave(); } };
  const check = async () => {
    if (document.visibilityState !== 'visible') return;
    const res = await fetch('/api/me', { cache: 'no-store' }).catch(() => null);
    if (res?.ok && (await res.json().catch(() => null))?.uid === null) out(); // gangguan server tidak dianggap logout
  };
  let ch: BroadcastChannel | undefined;
  try { ch = new BroadcastChannel(CHANNEL); ch.onmessage = out; } catch {}
  const id = setInterval(check, 60000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  return () => { ch?.close(); clearInterval(id); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); };
}
