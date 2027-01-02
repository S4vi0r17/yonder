import { confirmOnSecondTap, find } from './dom.ts';
import { pushState } from './push.ts';
import { texts } from './texts.ts';

interface SessionActions {
  isHidden: () => boolean;
  enablePush: () => Promise<void>;
  toggleSharing: () => void;
  leave: () => void;
}

const dialog = find<HTMLDialogElement>('settings');

export function setUpSettings() {
  find('open-settings').ariaLabel = texts.settings;
  find('open-settings').addEventListener('click', () => dialog.showModal());
  find('close-settings').addEventListener('click', closeSettings);
}

export function closeSettings() {
  dialog.close();
}

/** Lo que solo tiene sentido después de entrar. Se va cuando `signal` se cancela. */
export function setUpSessionSettings(actions: SessionActions, signal: AbortSignal) {
  const onClick = (id: string, action: () => void) => find(id).addEventListener('click', action, { signal });
  const refresh = () => render(actions.isHidden());

  showSessionSettings(true);
  signal.addEventListener('abort', () => showSessionSettings(false));

  onClick('open-settings', refresh);
  onClick('enable-push', async () => {
    await actions.enablePush();
    refresh();
  });
  onClick('toggle-sharing', () => {
    actions.toggleSharing();
    refresh();
  });
  confirmOnSecondTap(find<HTMLButtonElement>('leave'), actions.leave, signal);
}

function showSessionSettings(isVisible: boolean) {
  for (const group of dialog.querySelectorAll<HTMLElement>('.session')) group.hidden = !isVisible;
}

async function render(isHidden: boolean) {
  find('toggle-sharing').textContent = isHidden ? texts.showLocation : texts.hideLocation;
  const push = await pushState();
  const pushButton = find<HTMLButtonElement>('enable-push');
  pushButton.hidden = push === 'unsupported';
  pushButton.disabled = push !== 'off';
  const labels = { on: texts.pushOn, blocked: texts.pushBlocked, off: texts.enablePush, unsupported: '' };
  pushButton.textContent = labels[push];
}
