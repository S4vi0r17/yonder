import { confirmOnSecondTap, find } from './dom.ts';
import { pushState } from './push.ts';
import { texts } from './texts.ts';

interface SettingsActions {
  isHidden: () => boolean;
  enablePush: () => Promise<void>;
  toggleSharing: () => void;
  leave: () => void;
}

const dialog = find<HTMLDialogElement>('settings');

export function setUpSettings(actions: SettingsActions, signal: AbortSignal) {
  const onClick = (id: string, action: () => void) => find(id).addEventListener('click', action, { signal });

  onClick('open-settings', () => {
    render(actions.isHidden());
    dialog.showModal();
  });
  onClick('close-settings', closeSettings);
  onClick('enable-push', async () => {
    await actions.enablePush();
    render(actions.isHidden());
  });
  onClick('toggle-sharing', () => {
    actions.toggleSharing();
    render(actions.isHidden());
  });
  confirmOnSecondTap(find<HTMLButtonElement>('leave'), actions.leave, signal);
}

export function closeSettings() {
  dialog.close();
}

async function render(isHidden: boolean) {
  find('toggle-sharing').textContent = isHidden ? texts.share : texts.hide;
  const push = await pushState();
  const pushButton = find<HTMLButtonElement>('enable-push');
  pushButton.hidden = push === 'unsupported';
  pushButton.disabled = push !== 'off';
  const labels = { on: texts.pushOn, blocked: texts.pushBlocked, off: texts.enablePush, unsupported: '' };
  pushButton.textContent = labels[push];
}
