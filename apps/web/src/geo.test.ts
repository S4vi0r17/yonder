import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areTogether, bearingBetween, distanceBetween, heartRate, turnBetween } from './geo.ts';

const lima = { lat: -12.0464, lon: -77.0428 };
const cusco = { lat: -13.5319, lon: -71.9675 };
const tokyo = { lat: 35.6762, lon: 139.6503 };

const near = (actual: number, expected: number, margin: number) =>
  assert.ok(Math.abs(actual - expected) <= margin, `${actual} no está cerca de ${expected}`);

test('de Lima, Cusco queda al este y un poco al sur', () => {
  near(distanceBetween(lima, cusco), 574_000, 5_000);
  near(bearingBetween(lima, cusco), 107, 2);
});

test('a Tokio se apunta cruzando el Pacífico, no dando la vuelta por África', () => {
  near(distanceBetween(lima, tokyo), 15_500_000, 100_000);
  const bearing = bearingBetween(lima, tokyo);
  assert.ok(bearing > 270 && bearing < 360, `rumbo ${bearing}`);
});

test('la aguja pasa por el norte en vez de dar la vuelta entera', () => {
  assert.equal(turnBetween(350, 10), 20);
  assert.equal(turnBetween(10, 350), -20);
});

test('el corazón late más rápido cuanto más cerca', () => {
  assert.equal(heartRate(0), 140);
  assert.ok(heartRate(500) > heartRate(50_000));
  assert.equal(heartRate(20_000_000), 50);
});

test('un GPS malo no declara juntas a dos personas lejos', () => {
  assert.equal(areTogether(20, [5, 5]), true);
  assert.equal(areTogether(900, [2000, 2000]), false);
});
