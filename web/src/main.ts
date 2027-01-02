import './styles.css';
import { startCompass } from './compass.ts';
import { openCompassScreen } from './compass-screen.ts';
import { fillTexts, find, showScreen } from './dom.ts';
import { isInstalled, isSafari, setUpInstall } from './install.ts';
import { setUpJoinScreen } from './join-screen.ts';
import { setUpLanguage } from './language.ts';
import { registerServiceWorker, unsubscribe } from './push.ts';
import { Scene } from './scene/scene.ts';
import { setUpSettings } from './settings.ts';
import { texts } from './texts.ts';
import { setUpTheme } from './theme.ts';
import { toast } from './toast.ts';

const TOKEN_KEY = 'yonder-token';

const scene = new Scene(find<HTMLCanvasElement>('scene'), document.querySelectorAll<HTMLElement>('.stage'));

async function start() {
  await startCompass();
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) enter(token);
  else showScreen(isSafari && !isInstalled ? 'install' : 'join');
}

function enter(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  showScreen('compass');
  openCompassScreen(token, scene, returnToJoin);
}

function returnToJoin() {
  localStorage.removeItem(TOKEN_KEY);
  unsubscribe().catch((error) => console.warn('No se pudieron apagar los avisos', error));
  showScreen('join');
  toast(texts.lostPlace);
}

fillTexts();
setUpSettings();
setUpInstall();
setUpLanguage();
setUpTheme(() => scene.refreshColors());
setUpJoinScreen(enter);
registerServiceWorker().catch((error) => console.warn('Sin service worker', error));

find('start').addEventListener('click', start);
find('skip-install').addEventListener('click', () => showScreen('join'));
