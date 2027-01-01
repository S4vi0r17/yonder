import { type Canvas, COLORS, pixel } from './sprites.ts';

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

interface Star {
  x: number;
  y: number;
  phase: number;
  isBright: boolean;
}

export interface Backdrop {
  image: HTMLCanvasElement;
  stars: Star[];
  window: { x: number; y: number };
}

// Siempre el mismo cielo: cambiar de tamaño no mueve las estrellas
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

export function createBackdrop(width: number, height: number): Backdrop {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  const canvas = image.getContext('2d');
  if (!canvas) throw new Error('Este navegador no tiene canvas');

  drawSky(canvas, width, height);
  drawMoon(canvas, width - 26, 24);
  const farHill = (x: number) => height - 60 + Math.sin(x / 23) * 7 + Math.sin(x / 9 + 2) * 2;
  const nearHill = (x: number) => height - 34 + Math.sin(x / 31 + 4) * 6 + Math.sin(x / 11) * 1.5;
  drawHill(canvas, width, height, farHill, COLORS.farHill);
  const houseX = Math.round(width * 0.78);
  const window = drawHouse(canvas, houseX, Math.round(farHill(houseX)));
  drawHill(canvas, width, height, nearHill, COLORS.nearHill);
  for (const at of [0.06, 0.13, 0.19, 0.9, 0.96]) drawPine(canvas, Math.round(width * at), nearHill(width * at));

  const random = randomFrom(1597);
  const stars = Array.from({ length: Math.round((width * height) / 620) }, () => ({
    x: Math.floor(random() * width),
    y: Math.floor(random() * height * 0.72),
    phase: random() * Math.PI * 2,
    isBright: random() > 0.82,
  }));
  return { image, stars: stars.filter(({ x, y }) => Math.hypot(x - width + 26, y - 24) > 15), window };
}

function drawSky(canvas: Canvas, width: number, height: number) {
  const last = COLORS.night.length - 1;
  for (let y = 0; y < height; y++) {
    const tone = (y / height) ** 1.5 * last;
    for (let x = 0; x < width; x++) {
      const threshold = ((BAYER[y % 4]?.[x % 4] ?? 0) + 0.5) / 16;
      const index = Math.min(last, Math.floor(tone) + (tone % 1 > threshold ? 1 : 0));
      pixel(canvas, x, y, COLORS.night[index] ?? COLORS.night[0]);
    }
  }
}

function drawMoon(canvas: Canvas, centerX: number, centerY: number) {
  const radius = 10;
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (Math.hypot(x, y) > radius + 0.4) continue;
      const isShaded = Math.hypot(x + 3, y + 3) > radius + 0.4;
      pixel(canvas, centerX + x, centerY + y, isShaded ? COLORS.moonShade : COLORS.moon);
    }
  }
  pixel(canvas, centerX - 4, centerY - 3, COLORS.moonShade, 3);
  pixel(canvas, centerX + 2, centerY + 2, COLORS.moonShade, 2);
  pixel(canvas, centerX + 1, centerY - 6, COLORS.moonShade, 2);
}

function drawHill(canvas: Canvas, width: number, height: number, top: (x: number) => number, color: string) {
  canvas.fillStyle = color;
  for (let x = 0; x < width; x++) {
    const y = Math.round(top(x));
    canvas.fillRect(x, y, 1, height - y);
  }
}

function drawHouse(canvas: Canvas, x: number, ground: number) {
  canvas.fillStyle = COLORS.house;
  canvas.fillRect(x - 6, ground - 8, 13, 12);
  for (let step = 0; step < 6; step++) canvas.fillRect(x - 8 + step, ground - 9 - step, 17 - step * 2, 1);
  canvas.fillRect(x + 3, ground - 15, 2, 5);
  return { x: x - 2, y: ground - 6 };
}

function drawPine(canvas: Canvas, x: number, ground: number) {
  canvas.fillStyle = COLORS.nearHill;
  for (let row = 0; row < 14; row++) {
    const half = Math.floor((row % 5) / 2 + row / 5);
    canvas.fillRect(x - half, Math.round(ground) - 13 + row, half * 2 + 1, 1);
  }
}
