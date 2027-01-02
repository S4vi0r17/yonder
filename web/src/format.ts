import { language, texts } from './texts.ts';

const MINUTE = 60_000;
const relative = new Intl.RelativeTimeFormat(texts.lang, { numeric: 'auto' });

export function timeAgo(at: number): string {
  const minutes = Math.round((Date.now() - at) / MINUTE);
  if (minutes < 1) return texts.justNow;
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour');
  return relative.format(-Math.round(minutes / 60 / 24), 'day');
}

export function formatDistance(meters: number): string {
  const isKilometers = meters >= 1000;
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: isKilometers ? 'kilometer' : 'meter',
    maximumFractionDigits: isKilometers && meters < 100_000 ? 1 : 0,
  }).format(isKilometers ? meters / 1000 : meters);
}

export function cardinal(bearing: number): string {
  return texts.cardinals[Math.round(bearing / 45) % 8] ?? '';
}
