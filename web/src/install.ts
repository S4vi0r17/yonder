import { find } from './dom.ts';
import { texts } from './texts.ts';

// Solo existe en navegadores basados en Chromium y TypeScript no lo conoce
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

export const isSafari = 'standalone' in navigator;
export const isInstalled = matchMedia('(display-mode: standalone)').matches;

/** Abre la instalación del navegador o, si no la ofrece, explica cómo hacerlo a mano. */
export function setUpInstall() {
  const button = find<HTMLButtonElement>('install-app');
  const steps = find('install-steps');
  let installPrompt: InstallPromptEvent | null = null;

  button.hidden = isInstalled;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event as InstallPromptEvent;
  });
  window.addEventListener('appinstalled', () => {
    button.hidden = true;
  });
  button.addEventListener('click', () => {
    if (installPrompt) {
      installPrompt.prompt();
      // El navegador solo deja usar cada aviso una vez
      installPrompt = null;
      return;
    }
    steps.textContent = isSafari ? texts.installSafari : texts.installFromMenu;
    steps.hidden = false;
  });
}
