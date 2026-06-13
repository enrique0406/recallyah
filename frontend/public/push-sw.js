/* Service worker dedicado a Web Push del gecko. Es independiente del SW de la
   PWA (vite-plugin-pwa): solo maneja 'push' y 'notificationclick'. Se registra
   en un scope propio (/push/) para convivir con el SW de la PWA sin pisarlo. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = data.title || 'Recallyah 🦎';
  const options = {
    body: data.body || '',
    icon: '/logo192.png',
    badge: '/favicon-zoom.png',
    tag: data.category || 'gecko',
    renotify: true,
    data: { url: '/', eventId: data.eventId || null, category: data.category || null },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});
