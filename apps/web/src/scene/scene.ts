import { turnBetween } from '../geo.ts';
import { type Backdrop, createBackdrop } from './backdrop.ts';
import { BIG_HEART, type Canvas, COLORS, drawHeart, drawLetter, HEART, pixel, SMALL_HEART } from './sprites.ts';

const LOGICAL_WIDTH = 180;
const MAX_DIAL_RADIUS = 66;
const TAU = Math.PI * 2;

interface View {
  isDialVisible: boolean;
  heading: number;
  /** Rumbo a la pareja; null mientras no se sabe dónde está. */
  bearing: number | null;
  bpm: number;
  isWindowLit: boolean;
  isTogether: boolean;
  west: string;
}

interface FloatingHeart {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

const hasReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export class Scene {
  readonly view: View = {
    isDialVisible: false,
    heading: 0,
    bearing: null,
    bpm: 50,
    isWindowLit: false,
    isTogether: false,
    west: 'W',
  };

  private readonly element: HTMLCanvasElement;
  private readonly dial: HTMLElement;
  private readonly canvas: Canvas;
  private backdrop: Backdrop = { image: document.createElement('canvas'), stars: [], window: { x: 0, y: 0 } };
  private scale = 1;
  private heading = 0;
  private needle = 0;
  private beat = 0;
  private lastFrame = 0;
  private nextHeartAt = 0;
  private hearts: FloatingHeart[] = [];

  constructor(element: HTMLCanvasElement, dial: HTMLElement) {
    const canvas = element.getContext('2d');
    if (!canvas) throw new Error('Este navegador no tiene canvas');
    this.element = element;
    this.dial = dial;
    this.canvas = canvas;
    new ResizeObserver(() => this.resize()).observe(element);
    this.resize();
    requestAnimationFrame(this.frame);
  }

  releaseHearts(count: number) {
    const { width, height } = this.element;
    for (let i = 0; i < count; i++) {
      this.hearts.push({
        x: Math.random() * width,
        y: height + Math.random() * count * 4,
        speed: 28 + Math.random() * 26,
        phase: Math.random() * TAU,
      });
    }
  }

  // Cada píxel del dibujo ocupa un número entero de píxeles de la pantalla; si no, se ven desparejos
  private resize() {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth || !clientHeight) return;
    const shortSide = Math.min(clientWidth, clientHeight);
    const deviceScale = Math.max(1, Math.round((shortSide * devicePixelRatio) / LOGICAL_WIDTH));
    this.scale = deviceScale / devicePixelRatio;
    this.element.width = Math.ceil(clientWidth / this.scale);
    this.element.height = Math.ceil(clientHeight / this.scale);
    this.backdrop = createBackdrop(this.element.width, this.element.height);
  }

  private frame = (time: number) => {
    const elapsed = Math.min(0.1, (time - this.lastFrame) / 1000);
    this.lastFrame = time;
    this.advance(elapsed, time / 1000);
    this.canvas.drawImage(this.backdrop.image, 0, 0);
    this.drawStars(time / 1000);
    this.drawWindow();
    if (this.view.isDialVisible) this.drawDial();
    for (const heart of this.hearts) {
      drawHeart(this.canvas, SMALL_HEART, heart.x + Math.sin(heart.phase + heart.y / 14) * 5, heart.y);
    }
    requestAnimationFrame(this.frame);
  };

  private advance(elapsed: number, time: number) {
    const ease = 1 - Math.exp(-elapsed * 8);
    this.heading += turnBetween(this.heading, this.view.heading) * ease;
    const search = hasReducedMotion.matches ? 0 : Math.sin(time * 0.9) * 70;
    const target = this.view.bearing === null ? this.heading + search : this.view.bearing;
    this.needle += turnBetween(this.needle, target) * ease;
    this.beat = (this.beat + (elapsed * this.view.bpm) / 60) % 1;

    for (const heart of this.hearts) heart.y -= heart.speed * elapsed;
    this.hearts = this.hearts.filter(({ y }) => y > -8);
    if (this.view.isTogether && time > this.nextHeartAt && !hasReducedMotion.matches) {
      this.releaseHearts(1);
      this.nextHeartAt = time + 0.35;
    }
  }

  private drawStars(time: number) {
    for (const { x, y, phase, isBright } of this.backdrop.stars) {
      const glow = hasReducedMotion.matches ? 1 : Math.sin(time * 1.4 + phase);
      if (glow < -0.75) continue;
      pixel(this.canvas, x, y, isBright ? COLORS.star : COLORS.dimStar);
      if (!isBright || glow < 0.7) continue;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const) {
        pixel(this.canvas, x + dx, y + dy, COLORS.dimStar);
      }
    }
  }

  private drawWindow() {
    const { x, y } = this.backdrop.window;
    pixel(this.canvas, x, y, this.view.isWindowLit ? COLORS.windowOn : COLORS.windowOff, 5);
    this.canvas.fillStyle = COLORS.house;
    this.canvas.fillRect(x + 2, y, 1, 5);
    this.canvas.fillRect(x, y + 2, 5, 1);
  }

  private drawDial() {
    const canvasBox = this.element.getBoundingClientRect();
    const box = this.dial.getBoundingClientRect();
    const centerX = Math.round((box.left + box.width / 2 - canvasBox.left) / this.scale);
    const centerY = Math.round((box.top + box.height / 2 - canvasBox.top) / this.scale);
    const radius = Math.floor(Math.min(MAX_DIAL_RADIUS, Math.min(box.width, box.height) / this.scale / 2 - 2));
    if (radius < 24) return;

    this.drawFace(centerX, centerY, radius);
    this.drawMarks(centerX, centerY, radius);
    this.drawNeedle(centerX, centerY, radius);
  }

  private drawFace(centerX: number, centerY: number, radius: number) {
    for (let y = -radius; y <= radius; y++) {
      for (const [inset, color] of [
        [0, COLORS.nearHill],
        [1, y > 0 ? COLORS.ringShade : COLORS.ring],
        [4, COLORS.nearHill],
        [5, COLORS.faceEdge],
        [8, COLORS.face],
      ] as const) {
        const inner = radius - inset;
        if (Math.abs(y) > inner) continue;
        // El 0.4 redondea los polos: sin él sobresale un píxel suelto
        const half = Math.floor(Math.sqrt((inner + 0.4) ** 2 - y ** 2));
        this.canvas.fillStyle = color;
        this.canvas.fillRect(centerX - half, centerY + y, half * 2 + 1, 1);
      }
    }
  }

  private at(angle: number, distance: number): [number, number] {
    const turn = ((angle - this.heading) * Math.PI) / 180;
    return [Math.sin(turn) * distance, -Math.cos(turn) * distance];
  }

  private drawMarks(centerX: number, centerY: number, radius: number) {
    const marks = radius - 14;
    for (let angle = 0; angle < 360; angle += 15) {
      if (angle % 90 === 0) continue;
      const [x, y] = this.at(angle, marks);
      pixel(this.canvas, centerX + x, centerY + y, COLORS.faded, angle % 45 === 0 ? 2 : 1);
    }
    ['N', 'E', 'S', this.view.west].forEach((letter, index) => {
      const [x, y] = this.at(index * 90, marks);
      drawLetter(this.canvas, letter, centerX + x, centerY + y, index === 0 ? COLORS.ring : COLORS.faded);
    });
  }

  private drawNeedle(centerX: number, centerY: number, radius: number) {
    const reach = radius - 30;
    const isLost = this.view.bearing === null;
    for (let step = -reach * 0.5; step <= reach; step++) {
      const [x, y] = this.at(this.needle, step);
      const color = step < 0 || isLost ? COLORS.faded : COLORS.cream;
      pixel(this.canvas, centerX + x - 1, centerY + y - 1, color, 2);
    }
    pixel(this.canvas, centerX - 3, centerY - 3, COLORS.nearHill, 6);
    pixel(this.canvas, centerX - 2, centerY - 2, COLORS.ring, 4);

    // Dos golpes y una pausa, como un corazón
    const isBeating = this.beat < 0.14 || (this.beat > 0.26 && this.beat < 0.4);
    const sprite = isBeating && !isLost && !hasReducedMotion.matches ? BIG_HEART : HEART;
    const [x, y] = this.at(this.needle, reach);
    drawHeart(this.canvas, sprite, centerX + x, centerY + y, isLost);
  }
}
