import type { ColorName, Colors } from './colors.ts';
import type { Sprite } from './sprites.ts';

export const STITCH = 3;

export interface Fabric {
  canvas: CanvasRenderingContext2D;
  colors: Colors;
}

const SYMBOLS: Record<string, ColorName> = { f: 'foreground', m: 'muted', p: 'primary', a: 'accent' };

export function fillRect(
  { canvas, colors }: Fabric,
  x: number,
  y: number,
  width: number,
  height: number,
  color: ColorName,
) {
  canvas.fillStyle = colors[color];
  canvas.fillRect(Math.round(x), Math.round(y), width, height);
}

/** Puntada llena: un cuadro con el agujero por donde pasó la aguja. */
export function fullStitch(fabric: Fabric, x: number, y: number, color: ColorName) {
  fillRect(fabric, x, y, STITCH, STITCH, color);
  fillRect(fabric, x + 1, y, 1, 1, 'background');
}

export function crossStitch(fabric: Fabric, x: number, y: number, color: ColorName) {
  for (const [dx, dy] of [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ] as const) {
    fillRect(fabric, x + dx, y + dy, 1, 1, color);
  }
}

/** Borda el dibujo con su centro en (x, y). */
export function sew(fabric: Fabric, sprite: Sprite, x: number, y: number) {
  const left = Math.round(x - ((sprite[0]?.length ?? 0) * STITCH) / 2);
  const top = Math.round(y - (sprite.length * STITCH) / 2);
  forEachStitch(sprite, (column, row, color) => {
    fullStitch(fabric, left + column * STITCH, top + row * STITCH, color);
  });
}

/** El mismo dibujo, pero de un píxel por puntada y desde su esquina. */
export function drawSmall(fabric: Fabric, sprite: Sprite, x: number, y: number) {
  forEachStitch(sprite, (column, row, color) => {
    fillRect(fabric, Math.round(x) + column, Math.round(y) + row, 1, 1, color);
  });
}

export function forEachStitch(sprite: Sprite, draw: (column: number, row: number, color: ColorName) => void) {
  sprite.forEach((symbols, row) => {
    [...symbols].forEach((symbol, column) => {
      const color = SYMBOLS[symbol];
      if (color) draw(column, row, color);
    });
  });
}
