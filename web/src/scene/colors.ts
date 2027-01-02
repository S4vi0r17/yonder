const COLOR_NAMES = ['background', 'foreground', 'muted', 'primary', 'accent'] as const;

export type ColorName = (typeof COLOR_NAMES)[number];
export type Colors = Record<ColorName, string>;

// El Canvas no entiende light-dark(): el color se le pregunta a un elemento que sí
export function resolveColors(element: HTMLElement): Colors {
  const resolve = (name: ColorName) => {
    element.style.color = `var(--${name})`;
    return getComputedStyle(element).color;
  };
  return Object.fromEntries(COLOR_NAMES.map((name) => [name, resolve(name)])) as Colors;
}
