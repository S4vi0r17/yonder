type Theme = 'system' | 'light' | 'dark';

const THEME_KEY = 'yonder-theme';

/** Sin una elección guardada, manda el tema del sistema. */
export function setUpTheme(onChange: () => void) {
  const options = document.querySelectorAll<HTMLInputElement>('input[name="theme"]');
  let theme = (localStorage.getItem(THEME_KEY) ?? 'system') as Theme;

  const apply = () => {
    document.documentElement.dataset.theme = theme;
    const background = getComputedStyle(document.documentElement).backgroundColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    onChange();
  };

  for (const option of options) {
    option.checked = option.value === theme;
    option.addEventListener('change', () => {
      theme = option.value as Theme;
      localStorage.setItem(THEME_KEY, theme);
      apply();
    });
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  apply();
}
