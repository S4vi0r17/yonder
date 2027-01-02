import { crossStitch, type Fabric, STITCH } from './stitch.ts';

export function drawBand(fabric: Fabric, width: number) {
  for (let column = 0; column * STITCH < width; column++) {
    const step = column % 6;
    const x = column * STITCH;
    crossStitch(fabric, x, step < 3 ? 3 + step * 3 : 18 - step * 3, 'accent');
    if (step === 3) crossStitch(fabric, x, 3, 'primary');
  }
}
