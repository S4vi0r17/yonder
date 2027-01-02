import type { Look } from '../connection.ts';
import { turnBetween } from '../geo.ts';
import {
  BIG_HEART,
  BIRD,
  type Canvas,
  COLOR_NAMES,
  type Colors,
  crossStitch,
  drawNorth,
  drawSmall,
  fullStitch,
  HEART,
  HOUSE,
  LOST_HEART,
  PEOPLE,
  pixel,
  STITCH,
  sew,
  TREE,
} from './sprites.ts';

const LOGICAL_WIDTH = 144;
// Los 28rem de .screen: en una computadora el dibujo no crece más que su columna
const MAX_SCREEN_WIDTH = 448;
const MAX_RING_RADIUS = 54;
const SEWN_HEART_LASTS = 6;
const STITCHES_PER_SECOND = 16;
const TAU = Math.PI * 2;

interface View {
  isDialVisible: boolean;
  heading: number;
  /** Rumbo a la pareja; null mientras no se sabe dónde está. */
  bearing: number | null;
  bpm: number;
  isPartnerOnline: boolean;
  isTogether: boolean;
  myLook: Look;
  partnerLook: Look;
}

interface FloatingHeart {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

const hasReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export class Scene {
  readonly view: View = {
    isDialVisible: false,
    heading: 0,
    bearing: null,
    bpm: 50,
    isPartnerOnline: false,
    isTogether: false,
    myLook: 'short',
    partnerLook: 'long',
  };

  private readonly element: HTMLCanvasElement;
  private readonly stages: HTMLElement[];
  private readonly canvas: Canvas;
  private colors: Colors;
  private scale = 1;
  private heading = 0;
  private needle = 0;
  private beat = 0;
  private time = 0;
  private sewingSince = Number.NEGATIVE_INFINITY;
  private nextHeartAt = 0;
  private hearts: FloatingHeart[] = [];

  /** Cada `stage` reserva en el HTML el espacio de un dibujo. */
  constructor(element: HTMLCanvasElement, stages: Iterable<HTMLElement>) {
    const canvas = element.getContext('2d');
    if (!canvas) throw new Error('Este navegador no tiene canvas');
    this.element = element;
    this.stages = [...stages];
    this.canvas = canvas;
    this.colors = resolveColors(element);
    new ResizeObserver(() => this.resize()).observe(element);
    this.resize();
    requestAnimationFrame(this.frame);
  }

  readColors() {
    this.colors = resolveColors(this.element);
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

  /** Borda un corazón grande en lugar del mapa, puntada por puntada. */
  sewHeart() {
    this.sewingSince = this.time;
  }

  // Cada píxel del dibujo ocupa un número entero de píxeles de la pantalla; si no, se ven desparejos
  private resize() {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth || !clientHeight) return;
    const shortSide = Math.min(clientWidth, clientHeight, MAX_SCREEN_WIDTH);
    const deviceScale = Math.max(1, Math.round((shortSide * devicePixelRatio) / LOGICAL_WIDTH));
    this.scale = deviceScale / devicePixelRatio;
    this.element.width = Math.ceil(clientWidth / this.scale);
    this.element.height = Math.ceil(clientHeight / this.scale);
  }

  private frame = (timestamp: number) => {
    const time = timestamp / 1000;
    this.advance(Math.min(0.1, time - this.time), time);
    this.time = time;
    this.canvas.fillStyle = this.colors.background;
    this.canvas.fillRect(0, 0, this.element.width, this.element.height);
    this.drawBand();
    for (const stage of this.stages) if (stage.clientHeight > 0) this.drawStage(stage);
    for (const { x, y, phase } of this.hearts) {
      drawSmall(this.canvas, HEART, x + Math.sin(phase + y / 14) * 5, y, this.colors);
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

  private areaOf(stage: HTMLElement): Area {
    const box = stage.getBoundingClientRect();
    return {
      x: Math.round(box.left / this.scale),
      y: Math.round(box.top / this.scale),
      width: Math.round(box.width / this.scale),
      height: Math.round(box.height / this.scale),
    };
  }

  private drawStage(stage: HTMLElement) {
    const area = this.areaOf(stage);
    const x = area.x + Math.round(area.width / 2);
    const y = area.y + Math.round(area.height / 2);
    const sewingFor = this.time - this.sewingSince;
    const { look } = stage.dataset;
    if (look === 'short' || look === 'long') sew(this.canvas, PEOPLE[look], x, y, this.colors);
    else if (!this.view.isDialVisible) this.drawCouple(x, y);
    else if (this.view.isTogether) this.drawSewnHeart(x, y, Number.POSITIVE_INFINITY);
    else if (sewingFor < SEWN_HEART_LASTS) this.drawSewnHeart(x, y, sewingFor);
    else this.drawMap(x, y, area);
  }

  private drawBand() {
    for (let column = 0; column * STITCH < this.element.width; column++) {
      const step = column % 6;
      const x = column * STITCH;
      crossStitch(this.canvas, x, step < 3 ? 3 + step * 3 : 18 - step * 3, this.colors.accent);
      if (step === 3) crossStitch(this.canvas, x, 3, this.colors.primary);
    }
  }

  private drawCouple(x: number, y: number) {
    sew(this.canvas, PEOPLE.short, x - 26, y, this.colors);
    sew(this.canvas, PEOPLE.long, x + 26, y, this.colors);
    HEART.forEach((row, dy) => {
      [...row].forEach((symbol, dx) => {
        if (symbol === '.' || dx % 2 !== dy % 2) return;
        crossStitch(this.canvas, x - 10 + dx * STITCH, y - 9 + dy * STITCH, this.colors.primary);
      });
    });
  }

  private drawSewnHeart(x: number, y: number, sewingFor: number) {
    const size = STITCH * 2;
    let left = hasReducedMotion.matches ? Number.POSITIVE_INFINITY : sewingFor * STITCHES_PER_SECOND;
    HEART.forEach((row, dy) => {
      [...row].forEach((symbol, dx) => {
        if (symbol === '.' || left-- <= 0) return;
        for (const [ox, oy] of [
          [0, 0],
          [STITCH, 0],
          [0, STITCH],
          [STITCH, STITCH],
        ] as const) {
          const stitchX = x - 21 + dx * size + ox;
          fullStitch(this.canvas, stitchX, y - 38 + dy * size + oy, this.colors.primary, this.colors);
        }
      });
    });
    sew(this.canvas, PEOPLE[this.view.myLook], x - 14, y + 20, this.colors);
    sew(this.canvas, PEOPLE[this.view.partnerLook], x + 14, y + 20, this.colors);
  }

  private drawMap(x: number, y: number, { width, height }: Area) {
    const radius = Math.floor(Math.min(MAX_RING_RADIUS, width / 2 - 16, height / 2 - 14));
    if (radius < 24) return;
    this.drawScenery(x, y, radius, width, height);

    for (let angle = 0; angle < 360; angle += 10) {
      const [dx, dy] = this.at(angle, radius);
      const color = angle % 30 === 0 ? this.colors.foreground : this.colors.accent;
      crossStitch(this.canvas, x + dx - 1, y + dy - 1, color);
    }
    const [northX, northY] = this.at(0, radius);
    drawNorth(this.canvas, x + northX, y + northY, this.colors);

    this.drawThread(x, y, radius);
    sew(this.canvas, PEOPLE[this.view.myLook], x, y, this.colors);
  }

  // El paisaje va en las esquinas y se quita antes de estorbar al corazón
  private drawScenery(x: number, y: number, radius: number, width: number, height: number) {
    const sideways = width / 2;
    const upright = Math.min(height / 2 - 10, radius + 12);
    if (Math.hypot(sideways - 10, upright - 10) < radius + 15) return;
    sew(this.canvas, TREE, x - sideways, y - upright, this.colors);
    sew(this.canvas, BIRD, x - sideways + 20, y - upright - 6, this.colors);
    sew(this.canvas, TREE, x + sideways, y - upright, this.colors);
    sew(this.canvas, TREE, x - sideways, y + upright, this.colors);
    sew(this.canvas, HOUSE, x + sideways - 3, y + upright, this.colors);
    if (this.view.isPartnerOnline) this.drawSmoke(x + sideways + 3, y + upright - 14);
  }

  // La chimenea echa humo cuando la otra persona tiene la app abierta
  private drawSmoke(x: number, y: number) {
    const drift = hasReducedMotion.matches ? 0 : (this.time * 4) % 6;
    for (let puff = 0; puff < 3; puff++) {
      const rise = puff * 6 + drift;
      crossStitch(this.canvas, x + Math.sin(rise / 4) * 2, y - rise, this.colors.muted);
    }
  }

  private at(angle: number, distance: number): [number, number] {
    const turn = ((angle - this.heading) * Math.PI) / 180;
    return [Math.sin(turn) * distance, -Math.cos(turn) * distance];
  }

  private drawThread(x: number, y: number, radius: number) {
    const isLost = this.view.bearing === null;
    const color = isLost ? this.colors.accent : this.colors.primary;
    const march = hasReducedMotion.matches || isLost ? 0 : (this.time * 6) % 8;
    for (let step = 14; step < radius - 12; step++) {
      if ((step - march + 8) % 8 >= 5) continue;
      const [dx, dy] = this.at(this.needle, step);
      pixel(this.canvas, x + dx - 1, y + dy - 1, color, 2);
    }

    const [dx, dy] = this.at(this.needle, radius);
    const heartX = x + Math.round(dx);
    const heartY = y + Math.round(dy);
    this.canvas.fillStyle = this.colors.background;
    this.canvas.fillRect(heartX - 13, heartY - 12, 27, 24);
    // Dos golpes y una pausa, como un corazón
    const isBeating = this.beat < 0.14 || (this.beat > 0.26 && this.beat < 0.4);
    const beating = isBeating && !hasReducedMotion.matches ? BIG_HEART : HEART;
    sew(this.canvas, isLost ? LOST_HEART : beating, heartX, heartY, this.colors);
  }
}

// El Canvas no entiende light-dark(): el color se le pregunta a un elemento que sí
function resolveColors(element: HTMLElement): Colors {
  const resolve = (name: string) => {
    element.style.color = `var(--${name})`;
    return getComputedStyle(element).color;
  };
  return Object.fromEntries(COLOR_NAMES.map((name) => [name, resolve(name)])) as Colors;
}
