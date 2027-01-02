import { LANGUAGE_KEY, texts } from './texts.ts';

export function setUpLanguage() {
  for (const option of document.querySelectorAll<HTMLInputElement>('input[name="language"]')) {
    option.checked = option.value === texts.lang;
    option.addEventListener('change', () => {
      localStorage.setItem(LANGUAGE_KEY, option.value);
      location.reload();
    });
  }
}
