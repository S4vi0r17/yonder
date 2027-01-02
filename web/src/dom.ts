import { texts } from './texts.ts';

export function find<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Falta #${id} en index.html`);
  return element as T;
}

const TOAST_DURATION = 5000;
const SCREENS = ['title', 'install', 'join', 'full', 'compass'] as const;

export function show(screen: (typeof SCREENS)[number]) {
  for (const id of SCREENS) find(id).hidden = id !== screen;
}

export function fillTexts() {
  document.documentElement.lang = texts.lang;
  for (const element of document.querySelectorAll<HTMLElement>('[data-text]')) {
    const text = texts[element.dataset.text as keyof typeof texts];
    if (typeof text !== 'string') throw new Error(`Falta el texto «${element.dataset.text}»`);
    element.textContent = text;
  }
}

/** El primer toque pregunta y el segundo confirma. */
export function confirmOnSecondTap(button: HTMLButtonElement, action: () => void, signal?: AbortSignal) {
  const label = button.textContent;
  let isArmed = false;
  const onClick = () => {
    if (isArmed) {
      action();
      return;
    }
    isArmed = true;
    button.textContent = texts.confirmRemove;
    setTimeout(() => {
      isArmed = false;
      button.textContent = label;
    }, 3000);
  };
  button.addEventListener('click', onClick, { signal });
}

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
