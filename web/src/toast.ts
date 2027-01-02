import { find } from './dom.ts';

const TOAST_DURATION = 5000;

let toastTimer = 0;

export function toast(message: string) {
  const element = find('toast');
  // Se vuelve a abrir para quedar encima de los ajustes si se abrieron después
  element.hidePopover();
  element.showPopover();
  element.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => element.hidePopover(), TOAST_DURATION);
}
