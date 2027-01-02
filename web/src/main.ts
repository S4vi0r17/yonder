import './styles.css';
import { openCompassScreen } from './compass-screen.ts';
import { joinPair, type TakenPlace } from './connection.ts';
import { confirmOnSecondTap, fillTexts, find, show, toast } from './dom.ts';
import { isInstalled, isSafari, setUpInstall } from './install.ts';
import { setUpLanguage } from './language.ts';
import { registerServiceWorker, unsubscribe } from './push.ts';
import { Scene } from './scene/scene.ts';
import { startCompass } from './sensors.ts';
import { setUpSettings } from './settings.ts';
import { texts, timeAgo } from './texts.ts';
import { setUpTheme } from './theme.ts';

const TOKEN_KEY = 'yonder-token';

const scene = new Scene(find<HTMLCanvasElement>('scene'), document.querySelectorAll<HTMLElement>('.stage'));
const form = find<HTMLFormElement>('join-form');

async function start() {
  await startCompass();
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) enter(token);
  else show(isSafari && !isInstalled ? 'install' : 'join');
}

function enter(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  show('compass');
  openCompassScreen(token, scene, () => {
    localStorage.removeItem(TOKEN_KEY);
    unsubscribe().catch((error) => console.warn('No se pudieron apagar los avisos', error));
    show('join');
    toast(texts.lostPlace);
  });
}

async function join(replace = 0) {
  const fields = new FormData(form);
  const result = await joinPair({
    name: String(fields.get('name')),
    key: String(fields.get('key')),
    look: String(fields.get('look')),
    replace,
  });
  if ('token' in result) {
    form.reset();
    enter(result.token);
  } else if ('places' in result) {
    showPlaces(result.places);
  } else {
    show('join');
    find('join-error').textContent = texts.errors[result.error];
  }
}

function showPlaces(places: TakenPlace[]) {
  find('places').replaceChildren(
    ...places.map(({ id, name, seenAt }) => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      const seen = document.createElement('small');
      seen.textContent = texts.seen(timeAgo(seenAt));
      label.append(name, seen);
      const button = document.createElement('button');
      button.textContent = texts.remove;
      confirmOnSecondTap(button, () => join(id));
      item.append(label, button);
      return item;
    }),
  );
  show('full');
}

function toggleKey() {
  const input = find<HTMLInputElement>('key');
  const isVisible = input.type === 'text';
  input.type = isVisible ? 'password' : 'text';
  find('show-key').ariaPressed = String(!isVisible);
}

fillTexts();
setUpSettings();
setUpInstall();
setUpLanguage();
setUpTheme(() => scene.readColors());
find('open-settings').ariaLabel = texts.settings;
find('show-key').ariaLabel = texts.showKey;
registerServiceWorker().catch((error) => console.warn('Sin service worker', error));

find('show-key').addEventListener('click', toggleKey);
find('start').addEventListener('click', start);
find('skip-install').addEventListener('click', () => show('join'));
find('full-back').addEventListener('click', () => show('join'));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  find('join-error').textContent = '';
  join();
});
