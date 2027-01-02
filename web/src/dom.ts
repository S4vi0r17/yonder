import { texts } from './texts.ts';

export function find<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Falta #${id} en index.html`);
  return element as T;
}

const SCREENS = ['title', 'install', 'join', 'full', 'compass'] as const;

export function showScreen(screen: (typeof SCREENS)[number]) {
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
    button.textContent = texts.confirm;
    setTimeout(() => {
      isArmed = false;
      button.textContent = label;
    }, 3000);
  };
  button.addEventListener('click', onClick, { signal });
}
