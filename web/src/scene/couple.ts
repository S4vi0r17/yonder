import type { Look } from '../connection.ts';
import { hasReducedMotion } from './motion.ts';
import { HEART, PEOPLE } from './sprites.ts';
import { crossStitch, type Fabric, forEachStitch, fullStitch, STITCH, sew } from './stitch.ts';

const STITCHES_PER_SECOND = 16;

export function drawCouple(fabric: Fabric, x: number, y: number) {
  sew(fabric, PEOPLE.short, x - 26, y);
  sew(fabric, PEOPLE.long, x + 26, y);
  forEachStitch(HEART, (column, row, color) => {
    if (column % 2 === row % 2) crossStitch(fabric, x - 10 + column * STITCH, y - 9 + row * STITCH, color);
  });
}

/** La pareja bajo un corazón grande, que se borda según los segundos que lleva. */
export function drawSewnHeart(fabric: Fabric, x: number, y: number, looks: [Look, Look], seconds: number) {
  const size = STITCH * 2;
  let left = hasReducedMotion.matches ? Number.POSITIVE_INFINITY : seconds * STITCHES_PER_SECOND;
  forEachStitch(HEART, (column, row, color) => {
    if (left-- <= 0) return;
    for (const [dx, dy] of [
      [0, 0],
      [STITCH, 0],
      [0, STITCH],
      [STITCH, STITCH],
    ] as const) {
      fullStitch(fabric, x - 21 + column * size + dx, y - 38 + row * size + dy, color);
    }
  });
  sew(fabric, PEOPLE[looks[0]], x - 14, y + 20);
  sew(fabric, PEOPLE[looks[1]], x + 14, y + 20);
}
