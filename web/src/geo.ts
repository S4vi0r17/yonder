export interface Point {
  lat: number;
  lon: number;
}

const EARTH_RADIUS = 6_371_000;
const FASTEST_AT = 30;
const SLOWEST_AT = 10_000_000;
const FASTEST_BPM = 140;
const SLOWEST_BPM = 50;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (value: number) => (value * 180) / Math.PI;

export const normalize = (angle: number) => ((angle % 360) + 360) % 360;

export function turnBetween(from: number, to: number): number {
  return normalize(to - from + 180) - 180;
}

export function distanceBetween(from: Point, to: Point): number {
  const halfLat = Math.sin(radians(to.lat - from.lat) / 2);
  const halfLon = Math.sin(radians(to.lon - from.lon) / 2);
  const chord = halfLat ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * halfLon ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(chord)));
}

/** Rumbo inicial del camino más corto sobre la Tierra, en grados desde el norte. */
export function bearingBetween(from: Point, to: Point): number {
  const fromLat = radians(from.lat);
  const toLat = radians(to.lat);
  const lon = radians(to.lon - from.lon);
  const east = Math.sin(lon) * Math.cos(toLat);
  const north = Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(lon);
  return normalize(degrees(Math.atan2(east, north)));
}

export function heartRate(distance: number): number {
  const progress = Math.log(distance / FASTEST_AT) / Math.log(SLOWEST_AT / FASTEST_AT);
  return FASTEST_BPM - (FASTEST_BPM - SLOWEST_BPM) * Math.min(1, Math.max(0, progress));
}

/** El GPS falla por varios metros: la cercanía se mide contra el error de los dos celulares. */
export function areTogether(distance: number, accuracies: [number, number]): boolean {
  return distance < Math.min(100, Math.max(25, accuracies[0] + accuracies[1]));
}
