const TEXTS = {
  es: {
    miss: (name) => `${name} te extraña`,
    ask: (name) => `${name} quiere saber dónde estás`,
    open: 'Abre la brújula',
  },
  en: {
    miss: (name) => `${name} misses you`,
    ask: (name) => `${name} wants to know where you are`,
    open: 'Open the compass',
  },
};

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const { kind, from } = event.data.json();
  const texts = navigator.language.startsWith('es') ? TEXTS.es : TEXTS.en;
  event.waitUntil(
    self.registration.showNotification(texts[kind](from), {
      body: texts.open,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: kind,
      renotify: true,
      vibrate: [80, 60, 80, 400, 80, 60, 80],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.focus() : self.clients.openWindow('/'))),
  );
});
