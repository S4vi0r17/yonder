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

// Un service worker no puede leer localStorage: el idioma elegido llega en su dirección
const LANGUAGE = new URLSearchParams(self.location.search).get('lang');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const { kind, from } = event.data.json();
  const texts = LANGUAGE === 'es' ? TEXTS.es : TEXTS.en;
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
