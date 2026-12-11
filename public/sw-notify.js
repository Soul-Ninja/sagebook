// Imported into the generated service worker (vite.config.ts → workbox.importScripts).
// Tapping a timer notification brings Sagebook forward (or opens it on the Cook tab).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      return open ? open.focus() : self.clients.openWindow('/cook');
    }),
  );
});
