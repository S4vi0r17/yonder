// Genera los iconos de la app desde el mismo corazón que dibuja la brújula: pnpm icons
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { HEART } from '../src/scene/sprites.ts';

type Color = [number, number, number, number];

const CLEAR: Color = [0, 0, 0, 0];
const WHITE: Color = [255, 255, 255, 255];
const NIGHT: Color = [11, 16, 38, 255];
const RING: Color = [242, 201, 138, 255];
const STAR: Color = [255, 244, 214, 255];
const HEART_COLORS: Record<string, Color> = {
  k: [74, 15, 51, 255],
  r: [255, 77, 115, 255],
  l: [255, 194, 207, 255],
  d: [201, 37, 79, 255],
};

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function png(size: number, grid: number, colorAt: (x: number, y: number) => Color): Buffer {
  const rows = Array.from({ length: size }, (_, y) => {
    const pixels = Array.from({ length: size }, (_, x) =>
      colorAt(Math.floor((x * grid) / size), Math.floor((y * grid) / size)),
    );
    return Buffer.from([0, ...pixels.flat()]);
  });
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const heartAt = (x: number, y: number) => HEART[y]?.[x] ?? '.';

const GRID = 32;
const STARS = new Set(['5,6', '26,5', '4,25', '27,26', '16,2']);

function iconColor(x: number, y: number): Color {
  const heart = HEART_COLORS[heartAt(x - 10, y - 11)];
  if (heart) return heart;
  const distance = Math.hypot(x - 15.5, y - 15.5);
  if (distance > 10.3 && distance < 12.2) return RING;
  return STARS.has(`${x},${y}`) ? STAR : NIGHT;
}

for (const size of [192, 512]) writeFileSync(`public/icon-${size}.png`, png(size, GRID, iconColor));
// Android pinta el badge de un solo color: solo importa la silueta
writeFileSync(
  'public/badge-96.png',
  png(96, 16, (x, y) => (heartAt(x - 1, y - 2) === '.' ? CLEAR : WHITE)),
);
