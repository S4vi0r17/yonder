import type { Look } from '../connection.ts';

// Un símbolo por puntada. Los nombres son los tokens de styles.css
export const COLOR_NAMES = ['background', 'foreground', 'muted', 'primary', 'accent'] as const;
export type Colors = Record<(typeof COLOR_NAMES)[number], string>;

const SYMBOLS: Record<string, keyof Colors> = { f: 'foreground', m: 'muted', p: 'primary', a: 'accent' };

type Sprite = readonly string[];

export const HEART: Sprite = ['.pp.pp.', 'ppppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'];
export const LOST_HEART: Sprite = HEART.map((row) => row.replaceAll('p', 'a'));
export const BIG_HEART: Sprite = [
  '.ppp.ppp.',
  'ppppppppp',
  'ppppppppp',
  'ppppppppp',
  '.ppppppp.',
  '..ppppp..',
  '...ppp...',
  '....p....',
];
export const TREE: Sprite = ['..a..', '.aaa.', '.aaa.', 'aaaaa', 'aaaaa', '..m..', '..m..'];
export const HOUSE: Sprite = ['...p...', '..ppp..', '.ppppp.', 'ppppppp', '.f.fff.', '.fffaf.', '.fffaf.'];
export const BIRD: Sprite = ['aa...', '.aaaa', '..aam', '..m..'];
const SHORT_HAIR: Sprite = ['.fff.', '.f.f.', '.....', 'ppppp', '.ppp.', '.f.f.'];
const LONG_HAIR: Sprite = ['.fff.', 'ff.ff', 'f...f', '.aaa.', 'aaaaa', '.f.f.'];
export const PEOPLE: Record<Look, Sprite> = { short: SHORT_HAIR, long: LONG_HAIR };
const NORTH: Sprite = ['f...f', 'ff..f', 'ff..f', 'f.f.f', 'f..ff', 'f..ff', 'f...f'];

export const STITCH = 3;

export type Canvas = CanvasRenderingContext2D;

export function pixel(canvas: Canvas, x: number, y: number, color: string, size = 1) {
  canvas.fillStyle = color;
  canvas.fillRect(Math.round(x), Math.round(y), size, size);
}

/** Puntada llena: un cuadro con el agujero por donde pasó la aguja. */
export function fullStitch(canvas: Canvas, x: number, y: number, color: string, colors: Colors) {
  pixel(canvas, x, y, color, STITCH);
  pixel(canvas, x + 1, y, colors.background);
}

export function crossStitch(canvas: Canvas, x: number, y: number, color: string) {
  for (const [dx, dy] of [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ] as const) {
    pixel(canvas, x + dx, y + dy, color);
  }
}

function colorOf(symbol: string, colors: Colors): string | undefined {
  const name = SYMBOLS[symbol];
  return name && colors[name];
}

/** Borda el dibujo con su centro en (x, y). */
export function sew(canvas: Canvas, sprite: Sprite, x: number, y: number, colors: Colors) {
  const left = Math.round(x - ((sprite[0]?.length ?? 0) * STITCH) / 2);
  const top = Math.round(y - (sprite.length * STITCH) / 2);
  sprite.forEach((row, dy) => {
    [...row].forEach((symbol, dx) => {
      const color = colorOf(symbol, colors);
      if (color) fullStitch(canvas, left + dx * STITCH, top + dy * STITCH, color, colors);
    });
  });
}

/** El mismo dibujo, pero de un píxel por símbolo. */
export function drawSmall(canvas: Canvas, sprite: Sprite, x: number, y: number, colors: Colors) {
  sprite.forEach((row, dy) => {
    [...row].forEach((symbol, dx) => {
      const color = colorOf(symbol, colors);
      if (color) pixel(canvas, Math.round(x) + dx, Math.round(y) + dy, color);
    });
  });
}

export function drawNorth(canvas: Canvas, x: number, y: number, colors: Colors) {
  canvas.fillStyle = colors.background;
  canvas.fillRect(Math.round(x) - 6, Math.round(y) - 7, 13, 15);
  drawSmall(canvas, NORTH, x - 2, y - 3, colors);
}
