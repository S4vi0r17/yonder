export const COLORS = {
  night: ['#0b1026', '#141640', '#251d57', '#46286c', '#743a78', '#a9506f'],
  star: '#fff4d6',
  dimStar: '#8a86c4',
  moon: '#ffeec2',
  moonShade: '#e0bd92',
  farHill: '#2b1b4d',
  nearHill: '#150f30',
  house: '#0d0922',
  windowOn: '#ffd166',
  windowOff: '#2f2352',
  face: '#100e2e',
  faceEdge: '#1e1b4b',
  ring: '#f2c98a',
  ringShade: '#a8705c',
  cream: '#fff4d6',
  faded: '#6f69a8',
} as const;

const HEART_PALETTE: Record<string, string> = { k: '#4a0f33', r: '#ff4d73', l: '#ffc2cf', d: '#c9254f' };
const LOST_PALETTE: Record<string, string> = { k: '#241d4d', r: '#7d76b5', l: '#bdb8e6', d: '#58518f' };

type Sprite = readonly string[];

export const HEART: Sprite = [
  '..kkk...kkk..',
  '.krrrk.krrrk.',
  'krllrrkrrrrrk',
  'krlrrrrrrrrdk',
  'krrrrrrrrrrdk',
  '.krrrrrrrrdk.',
  '..krrrrrrdk..',
  '...krrrrdk...',
  '....krrdk....',
  '.....kdk.....',
  '......k......',
];

export const BIG_HEART: Sprite = [
  '..kkkk...kkkk..',
  '.krrrrk.krrrrk.',
  'krrllrrkrrrrrrk',
  'krllrrrrrrrrrdk',
  'krlrrrrrrrrrrdk',
  'krrrrrrrrrrrrdk',
  '.krrrrrrrrrrdk.',
  '..krrrrrrrrdk..',
  '...krrrrrrdk...',
  '....krrrrdk....',
  '.....krrdk.....',
  '......kdk......',
  '.......k.......',
];

export const SMALL_HEART: Sprite = ['.rr.rr.', 'rllrrrr', 'rlrrrrd', '.rrrrd.', '..rrd..', '...d...'];

const LETTERS: Record<string, Sprite> = {
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
  E: ['#####', '#....', '####.', '#....', '#####'],
  S: ['.####', '#....', '.###.', '....#', '####.'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
};

export type Canvas = CanvasRenderingContext2D;

export function pixel(canvas: Canvas, x: number, y: number, color: string, size = 1) {
  canvas.fillStyle = color;
  canvas.fillRect(Math.round(x), Math.round(y), size, size);
}

function draw(canvas: Canvas, sprite: Sprite, x: number, y: number, colorOf: (key: string) => string | undefined) {
  const left = Math.round(x - (sprite[0]?.length ?? 0) / 2);
  const top = Math.round(y - sprite.length / 2);
  sprite.forEach((row, dy) => {
    [...row].forEach((key, dx) => {
      const color = colorOf(key);
      if (color) pixel(canvas, left + dx, top + dy, color);
    });
  });
}

export function drawHeart(canvas: Canvas, sprite: Sprite, x: number, y: number, isLost = false) {
  const palette = isLost ? LOST_PALETTE : HEART_PALETTE;
  draw(canvas, sprite, x, y, (key) => palette[key]);
}

export function drawLetter(canvas: Canvas, letter: string, x: number, y: number, color: string) {
  draw(canvas, LETTERS[letter] ?? [], x, y, (key) => (key === '#' ? color : undefined));
}
