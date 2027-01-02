import { find } from './dom.ts';

// Solo existe en navegadores basados en Chromium y TypeScript no lo conoce
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

/** El botón aparece solo si el navegador puede instalar la app y todavía no lo hizo. */
export function offerInstall() {
  const button = find<HTMLButtonElement>('install-app');
  let installPrompt: InstallPromptEvent | null = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event as InstallPromptEvent;
    button.hidden = false;
  });
  button.addEventListener('click', () => {
    button.hidden = true;
    installPrompt?.prompt();
  });
}
