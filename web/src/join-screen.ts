import { confirmOnSecondTap, find, showScreen } from './dom.ts';
import { timeAgo } from './format.ts';
import { joinPair, type TakenPlace } from './join.ts';
import { texts } from './texts.ts';

const form = find<HTMLFormElement>('join-form');

export function setUpJoinScreen(onJoined: (token: string) => void) {
  find('show-key').ariaLabel = texts.showKey;
  find('show-key').addEventListener('click', toggleKey);
  find('full-back').addEventListener('click', () => showScreen('join'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    join();
  });

  async function join(replace = 0) {
    find('join-error').textContent = '';
    const fields = new FormData(form);
    const result = await joinPair({
      name: String(fields.get('name')),
      key: String(fields.get('key')),
      look: String(fields.get('look')),
      replace,
    });
    if ('token' in result) {
      form.reset();
      onJoined(result.token);
    } else if ('places' in result) {
      find('places').replaceChildren(...result.places.map((place) => placeItem(place, () => join(place.id))));
      showScreen('full');
    } else {
      showScreen('join');
      find('join-error').textContent = texts.errors[result.error];
    }
  }
}

function placeItem({ name, seenAt }: TakenPlace, onReplace: () => void): HTMLLIElement {
  const seen = document.createElement('small');
  seen.textContent = texts.seen(timeAgo(seenAt));
  const label = document.createElement('span');
  label.append(name, seen);
  const button = document.createElement('button');
  button.textContent = texts.replace;
  confirmOnSecondTap(button, onReplace);
  const item = document.createElement('li');
  item.append(label, button);
  return item;
}

function toggleKey() {
  const input = find<HTMLInputElement>('key');
  const isVisible = input.type === 'text';
  input.type = isVisible ? 'password' : 'text';
  find('show-key').ariaPressed = String(!isVisible);
}
