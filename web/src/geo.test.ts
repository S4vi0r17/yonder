import { expect, test } from 'bun:test';
import { areTogether, bearingBetween, distanceBetween, heartRate, turnBetween } from './geo.ts';

const lima = { lat: -12.0464, lon: -77.0428 };
const cusco = { lat: -13.5319, lon: -71.9675 };
const tokyo = { lat: 35.6762, lon: 139.6503 };

test('de Lima, Cusco queda al este y un poco al sur', () => {
  expect(Math.abs(distanceBetween(lima, cusco) - 574_000)).toBeLessThan(5_000);
  expect(Math.abs(bearingBetween(lima, cusco) - 107)).toBeLessThan(2);
});

test('a Tokio se apunta cruzando el Pacífico, no dando la vuelta por África', () => {
  expect(Math.abs(distanceBetween(lima, tokyo) - 15_500_000)).toBeLessThan(100_000);
  const bearing = bearingBetween(lima, tokyo);
  expect(bearing).toBeGreaterThan(270);
});

test('la aguja pasa por el norte en vez de dar la vuelta entera', () => {
  expect(turnBetween(350, 10)).toBe(20);
  expect(turnBetween(10, 350)).toBe(-20);
});

test('el corazón late más rápido cuanto más cerca', () => {
  expect(heartRate(0)).toBe(140);
  expect(heartRate(500)).toBeGreaterThan(heartRate(50_000));
  expect(heartRate(20_000_000)).toBe(50);
});

test('un GPS malo no declara juntas a dos personas lejos', () => {
  expect(areTogether(20, [5, 5])).toBe(true);
  expect(areTogether(900, [2000, 2000])).toBe(false);
});
