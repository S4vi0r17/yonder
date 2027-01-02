import type { Look } from '../connection.ts';
import { turnBetween } from '../geo.ts';
import { drawBand } from './band.ts';
import { resolveColors } from './colors.ts';
import { drawCouple, drawSewnHeart } from './couple.ts';
import { FloatingHearts } from './floating-hearts.ts';
import { type Area, drawMap } from './map.ts';
import { hasReducedMotion } from './motion.ts';
import { PEOPLE } from './sprites.ts';
import { type Fabric, fillRect, sew } from './stitch.ts';

const LOGICAL_WIDTH = 144;
// Los 28rem de .screen: en una computadora el dibujo no crece más que su columna
const MAX_SCREEN_WIDTH = 448;
const SEWN_HEART_LASTS = 6;
const TOGETHER_HEART_INTERVAL = 0.35;

interface View {
  isMapVisible: boolean;
  heading: number;
  /** Rumbo a la pareja; null mientras no se sabe dónde está. */
  bearing: number | null;
  bpm: number;
  isPartnerOnline: boolean;
  isTogether: boolean;
  myLook: Look;
  partnerLook: Look;
}

/** Anima lo que dice `view` y decide qué dibujo va en cada `stage` del HTML. */
export class Scene {
  readonly view: View = {
    isMapVisible: false,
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
  private readonly fabric: Fabric;
  private readonly hearts = new FloatingHearts();
  private scale = 1;
  private heading = 0;
  private needle = 0;
  private beat = 0;
  private time = 0;
  private sewingSince = Number.NEGATIVE_INFINITY;
  private nextHeartAt = 0;

  constructor(element: HTMLCanvasElement, stages: Iterable<HTMLElement>) {
    const canvas = element.getContext('2d');
    if (!canvas) throw new Error('Este navegador no tiene canvas');
    this.element = element;
    this.stages = [...stages];
    this.fabric = { canvas, colors: resolveColors(element) };
    new ResizeObserver(() => this.resize()).observe(element);
    this.resize();
    requestAnimationFrame(this.frame);
  }

  refreshColors() {
    this.fabric.colors = resolveColors(this.element);
  }

  releaseHearts(count: number) {
    this.hearts.release(count, this.element.width, this.element.height);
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
    this.draw();
    requestAnimationFrame(this.frame);
  };

  private advance(elapsed: number, time: number) {
    const ease = 1 - Math.exp(-elapsed * 8);
    this.heading += turnBetween(this.heading, this.view.heading) * ease;
    const search = hasReducedMotion.matches ? 0 : Math.sin(time * 0.9) * 70;
    this.needle += turnBetween(this.needle, this.view.bearing ?? this.heading + search) * ease;
    this.beat = (this.beat + (elapsed * this.view.bpm) / 60) % 1;

    this.hearts.advance(elapsed);
    if (this.view.isTogether && time > this.nextHeartAt && !hasReducedMotion.matches) {
      this.releaseHearts(1);
      this.nextHeartAt = time + TOGETHER_HEART_INTERVAL;
    }
  }

  private draw() {
    const { width, height } = this.element;
    fillRect(this.fabric, 0, 0, width, height, 'background');
    drawBand(this.fabric, width);
    for (const stage of this.stages) if (stage.clientHeight > 0) this.drawStage(stage);
    this.hearts.draw(this.fabric);
  }

  private drawStage(stage: HTMLElement) {
    const area = this.areaOf(stage);
    const { centerX, centerY } = area;
    const { look } = stage.dataset;
    if (look === 'short' || look === 'long') {
      sew(this.fabric, PEOPLE[look], centerX, centerY);
      return;
    }
    if (!this.view.isMapVisible) {
      drawCouple(this.fabric, centerX, centerY);
      return;
    }
    const { isTogether, myLook, partnerLook } = this.view;
    const sewingFor = isTogether ? Number.POSITIVE_INFINITY : this.time - this.sewingSince;
    if (isTogether || sewingFor < SEWN_HEART_LASTS) {
      drawSewnHeart(this.fabric, centerX, centerY, [myLook, partnerLook], sewingFor);
      return;
    }
    drawMap(this.fabric, area, {
      time: this.time,
      heading: this.heading,
      needle: this.needle,
      beat: this.beat,
      isPartnerLost: this.view.bearing === null,
      isPartnerOnline: this.view.isPartnerOnline,
      look: myLook,
    });
  }

  private areaOf(stage: HTMLElement): Area {
    const box = stage.getBoundingClientRect();
    const width = Math.round(box.width / this.scale);
    const height = Math.round(box.height / this.scale);
    return {
      centerX: Math.round(box.left / this.scale) + Math.round(width / 2),
      centerY: Math.round(box.top / this.scale) + Math.round(height / 2),
      width,
      height,
    };
  }
}
