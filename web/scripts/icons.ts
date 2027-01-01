// Genera los iconos de la app desde el mismo corazón que dibuja la brújula: bun icons
import { crc32, deflateSync } from 'node:zlib';
import { HEART, STITCH } from '../src/scene/sprites.ts';

type Color = [number, number, number, number];

const CLEAR: Color = [0, 0, 0, 0];
const WHITE: Color = [255, 255, 255, 255];
// Los tokens background y primary del tema claro, en RGB
const BACKGROUND: Color = [254, 222, 236, 255];
const PRIMARY: Color = [132, 52, 95, 255];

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

function iconColor(x: number, y: number): Color {
  const column = Math.floor((x - 5) / STITCH);
  const row = Math.floor((y - 7) / STITCH);
  const isHole = (x - 5) % STITCH === 1 && (y - 7) % STITCH === 0;
  return heartAt(column, row) === '.' || isHole ? BACKGROUND : PRIMARY;
}

for (const size of [192, 512]) await Bun.write(`web/public/icon-${size}.png`, png(size, GRID, iconColor));
// Android pinta el badge de un solo color: solo importa la silueta
await Bun.write(
  'web/public/badge-96.png',
  png(96, 16, (x, y) => (heartAt(Math.floor((x - 1) / 2), Math.floor((y - 2) / 2)) === '.' ? CLEAR : WHITE)),
);
