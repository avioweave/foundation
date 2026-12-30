import { describe, expect, it } from 'vitest';
import {
  LATITUDE_MAX,
  LATITUDE_MIN,
  LONGITUDE_MAX,
  LONGITUDE_MIN,
  toGps,
  wrapLongitude,
  wrapWorldCoordinate,
} from './core.ts';

const WORLD_WIDTHS = [1, 2, 7, 160300];
const FINITE_VALUES = [
  Number.MIN_VALUE,
  -Number.MIN_VALUE,
  -1e12,
  -1,
  -0,
  0,
  1,
  1e12,
  Number.MAX_VALUE,
  -Number.MAX_VALUE,
];

describe('position/core invariant sweeps', () => {
  it('keeps wrapped world coordinates canonical, finite, and idempotent', () => {
    for (const width of WORLD_WIDTHS) {
      const halfWidth = width / 2;
      for (const value of FINITE_VALUES) {
        const wrapped = wrapWorldCoordinate(width, value);

        expect(Number.isFinite(wrapped)).toBe(true);
        expect(wrapped).toBeGreaterThanOrEqual(-halfWidth);
        expect(wrapped).toBeLessThanOrEqual(halfWidth);
        expect(wrapWorldCoordinate(width, wrapped)).toBe(wrapped);
        expect(Object.is(wrapped, -0)).toBe(false);
      }
    }
  });

  it('keeps wrapped longitudes canonical, finite, and idempotent', () => {
    for (const value of FINITE_VALUES) {
      const wrapped = wrapLongitude(value);

      expect(Number.isFinite(wrapped)).toBe(true);
      expect(wrapped).toBeGreaterThanOrEqual(LONGITUDE_MIN);
      expect(wrapped).toBeLessThanOrEqual(LONGITUDE_MAX);
      expect(wrapLongitude(wrapped)).toBe(wrapped);
      expect(Object.is(wrapped, -0)).toBe(false);
    }
  });

  it('keeps gps coordinates finite, bounded, and signed-zero normalized', () => {
    for (const width of WORLD_WIDTHS) {
      for (const x of FINITE_VALUES) {
        for (const y of FINITE_VALUES) {
          const gps = toGps(width, x, y);

          expect(Number.isFinite(gps.latitude)).toBe(true);
          expect(Number.isFinite(gps.longitude)).toBe(true);
          expect(gps.latitude).toBeGreaterThanOrEqual(LATITUDE_MIN);
          expect(gps.latitude).toBeLessThanOrEqual(LATITUDE_MAX);
          expect(gps.longitude).toBeGreaterThanOrEqual(LONGITUDE_MIN);
          expect(gps.longitude).toBeLessThanOrEqual(LONGITUDE_MAX);
          expect(Object.is(gps.latitude, -0)).toBe(false);
          expect(Object.is(gps.longitude, -0)).toBe(false);
        }
      }
    }
  });
});
