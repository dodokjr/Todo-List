// Service worker TodoFlow: menampilkan notifikasi sistem (juga di Chrome Android) dan membuka halaman tujuan saat diklik.
// Tidak menyimpan cache apa pun, jadi tidak memengaruhi cara aplikasi dimuat.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const href = (e.notification.data && e.notification.data.href) || '/dashboard/notifikasi';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const c = list.find((x) => 'focus' in x);
      if (c) { await c.focus(); c.postMessage({ type: 'tf-nav', href }); return; } // tab yang sudah terbuka dipakai, pindah halaman tanpa muat ulang
      return self.clients.openWindow(href);
    }),
  );
});

// Siap untuk Web Push (notifikasi saat aplikasi tertutup) bila server nanti mengirim {title, body, tag, href}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'TodoFlow', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'TodoFlow', { body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/favicon.ico', data: { href: d.href } }));
});
