const es = {
  lang: 'es',
  tagline: 'mi amor está allá, a lo lejos',
  start: 'Empezar',
  installApp: 'Instalar la app',
  installSafari: 'Toca Compartir y luego «Agregar a inicio»',
  installFromMenu: 'Abre el menú del navegador y busca «Instalar» o «Agregar a la pantalla principal»',
  installTitle: 'Primero, instálala',
  installIos: 'En Safari toca Compartir y luego «Agregar a inicio». Ábrela desde ahí: así llegan las notificaciones.',
  skipInstall: 'Seguir en el navegador',
  joinTitle: '¿Quién eres?',
  look: 'Elige tu personaje',
  shortHair: 'Pelo corto',
  longHair: 'Pelo largo',
  name: 'Tu nombre',
  key: 'Clave de los dos',
  showKey: 'Ver la clave',
  join: 'Entrar',
  fullTitle: 'Ya hay 2 corazones',
  fullText: '¿Cambiaste de celular? Reemplaza el tuyo.',
  remove: 'Reemplazar',
  confirmRemove: '¿Seguro?',
  back: 'Volver',
  miss: 'Te extraño',
  ask: '¿Dónde estás?',
  settings: 'Ajustes',
  language: 'Idioma',
  theme: 'Tema',
  themeSystem: 'Sistema',
  themeLight: 'Claro',
  themeDark: 'Oscuro',
  close: 'Cerrar',
  enablePush: 'Activar notificaciones',
  pushOn: 'Notificaciones activadas',
  pushBlocked: 'Notificaciones bloqueadas en el celular',
  hide: 'Ocultar mi ubicación',
  share: 'Mostrar mi ubicación',
  leave: 'Cerrar sesión',
  leaveNote: 'Tu lugar queda libre. Vuelves con la clave.',
  waiting: 'Esperando a tu otra mitad…',
  waitingHint: 'Pásale el link y la clave',
  connecting: 'Conectando…',
  online: 'mirando la brújula',
  noLocation: 'Aún no se ve su ubicación',
  locating: 'Buscando tu ubicación…',
  locationDenied: 'Permite la ubicación en los ajustes del celular',
  noCompass: 'Sin brújula: el norte está arriba',
  compassBlocked: 'No gira: permite los sensores de movimiento en el navegador',
  compassMissing: 'No gira: este celular o navegador no da el norte',
  calibrate: 'Mueve el celular haciendo un 8',
  hidden: 'Tu ubicación está oculta',
  together: '¡Están juntos!',
  cardinals: ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'],
  away: (distance: string, side: string) => `a ${distance}, al ${side}`,
  seen: (when: string) => `se conectó ${when}`,
  justNow: 'hace un momento',
  missReceived: (name: string) => `${name} te extraña`,
  askReceived: (name: string) => `${name} quiere saber dónde estás`,
  delivered: {
    screen: 'Lo está viendo ahora',
    push: 'Le llegó un aviso',
    nowhere: 'No le llegó: no tiene notificaciones activadas',
  },
  lostPlace: 'Entra de nuevo con la clave',
  errors: {
    wrongKey: 'Esa no es la clave',
    locked: 'Demasiados intentos. Espera 15 minutos',
    badName: 'Escribe un nombre de hasta 20 letras',
    other: 'No se pudo conectar. Intenta de nuevo',
  },
};

const en: typeof es = {
  lang: 'en',
  tagline: 'my love is over yonder',
  start: 'Start',
  installApp: 'Install the app',
  installSafari: 'Tap Share, then “Add to Home Screen”',
  installFromMenu: 'Open the browser menu and look for “Install” or “Add to Home screen”',
  installTitle: 'Install it first',
  installIos: 'In Safari, tap Share, then “Add to Home Screen”. Open it from there so notifications can arrive.',
  skipInstall: 'Continue in the browser',
  joinTitle: 'Who are you?',
  look: 'Choose your character',
  shortHair: 'Short hair',
  longHair: 'Long hair',
  name: 'Your name',
  key: 'The key you share',
  showKey: 'Show the key',
  join: 'Enter',
  fullTitle: 'There are already 2 hearts',
  fullText: 'New phone? Replace your old one.',
  remove: 'Replace',
  confirmRemove: 'Are you sure?',
  back: 'Back',
  miss: 'I miss you',
  ask: 'Where are you?',
  settings: 'Settings',
  language: 'Language',
  theme: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  close: 'Close',
  enablePush: 'Turn on notifications',
  pushOn: 'Notifications are on',
  pushBlocked: 'Notifications are blocked on this phone',
  hide: 'Hide my location',
  share: 'Show my location',
  leave: 'Sign out',
  leaveNote: 'Your place opens up. Come back with the key.',
  waiting: 'Waiting for your other half…',
  waitingHint: 'Send them the link and the key',
  connecting: 'Connecting…',
  online: 'looking at the compass',
  noLocation: 'Their location is not visible yet',
  locating: 'Finding your location…',
  locationDenied: 'Allow location in your phone settings',
  noCompass: 'No compass: north is up',
  compassBlocked: 'Not turning: allow motion sensors in your browser',
  compassMissing: 'Not turning: this phone or browser gives no north',
  calibrate: 'Move your phone in a figure 8',
  hidden: 'Your location is hidden',
  together: 'You are together!',
  cardinals: ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'],
  away: (distance: string, side: string) => `${distance} away, to the ${side}`,
  seen: (when: string) => `last here ${when}`,
  justNow: 'just now',
  missReceived: (name: string) => `${name} misses you`,
  askReceived: (name: string) => `${name} wants to know where you are`,
  delivered: {
    screen: 'They are seeing it now',
    push: 'They got a notification',
    nowhere: 'Not delivered: their notifications are off',
  },
  lostPlace: 'Enter again with the key',
  errors: {
    wrongKey: 'That is not the key',
    locked: 'Too many attempts. Wait 15 minutes',
    badName: 'Enter a name of up to 20 letters',
    other: 'Could not connect. Try again',
  },
};

export const LANGUAGE_KEY = 'yonder-language';

const language = localStorage.getItem(LANGUAGE_KEY) ?? navigator.language;
export const texts = language.startsWith('es') ? es : en;

const MINUTE = 60_000;
const relative = new Intl.RelativeTimeFormat(texts.lang, { numeric: 'auto' });

export function timeAgo(at: number): string {
  const minutes = Math.round((Date.now() - at) / MINUTE);
  if (minutes < 1) return texts.justNow;
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour');
  return relative.format(-Math.round(minutes / 60 / 24), 'day');
}

export function formatDistance(meters: number): string {
  const isKilometers = meters >= 1000;
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: isKilometers ? 'kilometer' : 'meter',
    maximumFractionDigits: isKilometers && meters < 100_000 ? 1 : 0,
  }).format(isKilometers ? meters / 1000 : meters);
}

export function cardinal(bearing: number): string {
  return texts.cardinals[Math.round(bearing / 45) % 8] ?? '';
}
