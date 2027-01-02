import type { Look } from '../connection.ts';

// Cada letra es una puntada y su color: foreground, muted, primary o accent
export type Sprite = readonly string[];

export const HEART: Sprite = ['.pp.pp.', 'ppppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'];
export const LOST_HEART: Sprite = HEART.map((row) => row.replaceAll('p', 'a'));
export const BIG_HEART: Sprite = [
  '.ppp.ppp.',
  'ppppppppp',
  'ppppppppp',
  'ppppppppp',
  '.ppppppp.',
  '..ppppp..',
  '...ppp...',
  '....p....',
];
export const TREE: Sprite = ['..a..', '.aaa.', '.aaa.', 'aaaaa', 'aaaaa', '..m..', '..m..'];
export const HOUSE: Sprite = ['...p...', '..ppp..', '.ppppp.', 'ppppppp', '.f.fff.', '.fffaf.', '.fffaf.'];
export const MESSENGER_BIRD: Sprite = ['...aa....', '...aaa...', 'a..aaaa..', 'aaaaaafm.', '.aaaaa.pp', '.......pp'];
const SHORT_HAIR: Sprite = ['.fff.', '.f.f.', '.....', 'ppppp', '.ppp.', '.f.f.'];
const LONG_HAIR: Sprite = ['.fff.', 'ff.ff', 'f...f', '.aaa.', 'aaaaa', '.f.f.'];
export const PEOPLE: Record<Look, Sprite> = { short: SHORT_HAIR, long: LONG_HAIR };
export const NORTH: Sprite = ['f...f', 'ff..f', 'ff..f', 'f.f.f', 'f..ff', 'f..ff', 'f...f'];
