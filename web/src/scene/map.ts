import type { Look } from '../connection.ts';
import { hasReducedMotion } from './motion.ts';
import { BIG_HEART, BIRD, HEART, HOUSE, LOST_HEART, NORTH, PEOPLE, TREE } from './sprites.ts';
import { crossStitch, drawSmall, type Fabric, fillRect, sew } from './stitch.ts';

const MAX_RADIUS = 54;
const MIN_RADIUS = 24;

export interface Area {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

interface MapState {
  time: number;
  heading: number;
  needle: number;
  /** Avance del latido, de 0 a 1. */
  beat: number;
  isPartnerLost: boolean;
  isPartnerOnline: boolean;
  look: Look;
}

export function drawMap(fabric: Fabric, area: Area, state: MapState) {
  const { centerX, centerY, width, height } = area;
  const radius = Math.floor(Math.min(MAX_RADIUS, width / 2 - 16, height / 2 - 14));
  if (radius < MIN_RADIUS) return;

  const pointAt = (angle: number, distance: number): [number, number] => {
    const turn = ((angle - state.heading) * Math.PI) / 180;
    return [centerX + Math.sin(turn) * distance, centerY - Math.cos(turn) * distance];
  };

  drawScenery(fabric, area, radius, state);
  drawRing(fabric, radius, pointAt);
  drawThread(fabric, radius, pointAt, state);
  drawHeart(fabric, pointAt(state.needle, radius), state);
  sew(fabric, PEOPLE[state.look], centerX, centerY);
}

type PointAt = (angle: number, distance: number) => [number, number];

// El paisaje va en las esquinas y se quita antes de estorbar al corazón
function drawScenery(fabric: Fabric, { centerX, centerY, width, height }: Area, radius: number, state: MapState) {
  const sideways = width / 2;
  const upright = Math.min(height / 2 - 10, radius + 12);
  if (Math.hypot(sideways - 10, upright - 10) < radius + 15) return;
  sew(fabric, TREE, centerX - sideways, centerY - upright);
  sew(fabric, BIRD, centerX - sideways + 20, centerY - upright - 6);
  sew(fabric, TREE, centerX + sideways, centerY - upright);
  sew(fabric, TREE, centerX - sideways, centerY + upright);
  sew(fabric, HOUSE, centerX + sideways - 3, centerY + upright);
  if (state.isPartnerOnline) drawSmoke(fabric, centerX + sideways + 3, centerY + upright - 14, state.time);
}

// La chimenea echa humo cuando la otra persona tiene la app abierta
function drawSmoke(fabric: Fabric, x: number, y: number, time: number) {
  const drift = hasReducedMotion.matches ? 0 : (time * 4) % 6;
  for (let puff = 0; puff < 3; puff++) {
    const rise = puff * 6 + drift;
    crossStitch(fabric, x + Math.sin(rise / 4) * 2, y - rise, 'muted');
  }
}

function drawRing(fabric: Fabric, radius: number, pointAt: PointAt) {
  for (let angle = 0; angle < 360; angle += 10) {
    const [x, y] = pointAt(angle, radius);
    crossStitch(fabric, x - 1, y - 1, angle % 30 === 0 ? 'foreground' : 'accent');
  }
  const [northX, northY] = pointAt(0, radius);
  fillRect(fabric, Math.round(northX) - 6, Math.round(northY) - 7, 13, 15, 'background');
  drawSmall(fabric, NORTH, northX - 2, northY - 3);
}

function drawThread(fabric: Fabric, radius: number, pointAt: PointAt, { time, needle, isPartnerLost }: MapState) {
  const march = hasReducedMotion.matches || isPartnerLost ? 0 : (time * 6) % 8;
  for (let step = 14; step < radius - 12; step++) {
    if ((step - march + 8) % 8 >= 5) continue;
    const [x, y] = pointAt(needle, step);
    fillRect(fabric, x - 1, y - 1, 2, 2, isPartnerLost ? 'accent' : 'primary');
  }
}

function drawHeart(fabric: Fabric, [x, y]: [number, number], { beat, isPartnerLost }: MapState) {
  const centerX = Math.round(x);
  const centerY = Math.round(y);
  fillRect(fabric, centerX - 13, centerY - 12, 27, 24, 'background');
  // Dos golpes y una pausa, como un corazón
  const isBeating = !hasReducedMotion.matches && (beat < 0.14 || (beat > 0.26 && beat < 0.4));
  sew(fabric, isPartnerLost ? LOST_HEART : isBeating ? BIG_HEART : HEART, centerX, centerY);
}
