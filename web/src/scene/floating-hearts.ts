import { HEART } from './sprites.ts';
import { drawSmall, type Fabric } from './stitch.ts';

interface FloatingHeart {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

export class FloatingHearts {
  private hearts: FloatingHeart[] = [];

  release(count: number, width: number, height: number) {
    for (let i = 0; i < count; i++) {
      this.hearts.push({
        x: Math.random() * width,
        y: height + Math.random() * count * 4,
        speed: 28 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  advance(elapsed: number) {
    for (const heart of this.hearts) heart.y -= heart.speed * elapsed;
    this.hearts = this.hearts.filter(({ y }) => y > -8);
  }

  draw(fabric: Fabric) {
    for (const { x, y, phase } of this.hearts) drawSmall(fabric, HEART, x + Math.sin(phase + y / 14) * 5, y);
  }
}
