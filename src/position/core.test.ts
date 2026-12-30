import { describe, expect, it } from 'vitest';
import {
  LATITUDE_MAX,
  LATITUDE_MIN,
  LONGITUDE_MAX,
  LONGITUDE_MIN,
  LONGITUDE_RANGE,
  snapWorldCoordinate,
  toGps,
  wrapLongitude,
  wrapWorldCoordinate,
} from './core.ts';

const WORLD_TILES_WIDE = 160300;

function nextNum(value: number, up = true): number {
  if (Number.isNaN(value) || value === Infinity) return value;
  if (value === 0) return Number.MIN_VALUE;

  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);

  view.setFloat64(0, value);

  let bits = view.getBigUint64(0);

  const offset = value > 0 ? 1n : -1n;
  if (up) bits += offset;
  else bits -= offset;

  view.setBigUint64(0, bits);

  return view.getFloat64(0);
}

describe('position/core', () => {
  it('exports the expected coordinate bounds', () => {
    expect(LONGITUDE_MAX).toBe(180);
    expect(LONGITUDE_MIN).toBe(-180);
    expect(LONGITUDE_RANGE).toBe(360);
    expect(LATITUDE_MAX).toBe(90);
    expect(LATITUDE_MIN).toBe(-90);
  });

  it('rounds world coordinates to the nearest tile', () => {
    expect(snapWorldCoordinate(12.4)).toBe(12);
    expect(snapWorldCoordinate(12.5)).toBe(13);
    expect(snapWorldCoordinate(-12.5)).toBe(-12);
    expect(snapWorldCoordinate(-12.6)).toBe(-13);
  });

  it('wraps world x into the canonical horizontal range', () => {
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, 0)).toBe(0);
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, WORLD_TILES_WIDE)).toBe(0);
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, WORLD_TILES_WIDE / 2)).toBe(
      WORLD_TILES_WIDE / 2
    );
    expect(
      wrapWorldCoordinate(WORLD_TILES_WIDE, WORLD_TILES_WIDE / 2 + 1)
    ).toBeCloseTo(-WORLD_TILES_WIDE / 2 + 1);
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, -WORLD_TILES_WIDE)).toBe(0);
    expect(
      wrapWorldCoordinate(WORLD_TILES_WIDE, -WORLD_TILES_WIDE / 2 - 1)
    ).toBeCloseTo(WORLD_TILES_WIDE / 2 - 1);
  });

  it('uses a unit fallback for zero and non-finite widths', () => {
    for (const width of [0, Infinity, -Infinity, NaN]) {
      expect(wrapWorldCoordinate(width, 0.5)).toBe(0.5);
      expect(wrapWorldCoordinate(width, 0.75)).toBe(-0.25);
      expect(wrapWorldCoordinate(width, -0.75)).toBe(0.25);
    }
  });

  it('uses the magnitude of a negative width', () => {
    expect(
      wrapWorldCoordinate(-WORLD_TILES_WIDE, WORLD_TILES_WIDE / 2 + 1)
    ).toBe(-WORLD_TILES_WIDE / 2 + 1);
  });

  it('normalizes non-positive and non-finite world widths', () => {
    for (const width of [0, -0, -1, -160, Infinity, -Infinity, NaN]) {
      const wrapped = wrapWorldCoordinate(width, 0.75);

      expect(Number.isFinite(wrapped)).toBe(true);
      expect(Object.is(wrapped, -0)).toBe(false);
      expect(wrapWorldCoordinate(width, -0)).toBe(0);

      const gps = toGps(width, 1, 1);
      expect(Number.isFinite(gps.latitude)).toBe(true);
      expect(Number.isFinite(gps.longitude)).toBe(true);
      expect(Object.is(gps.latitude, -0)).toBe(false);
      expect(Object.is(gps.longitude, -0)).toBe(false);
    }

    for (const width of [0, -0, Infinity, -Infinity, NaN]) {
      expect(toGps(width, 1, 1)).toEqual({ latitude: 0, longitude: 0 });
    }
  });

  it('maps world positions to gps-like coordinates', () => {
    expect(toGps(WORLD_TILES_WIDE, 0, 0)).toEqual({
      latitude: 0,
      longitude: 0,
    });
    expect(
      toGps(WORLD_TILES_WIDE, WORLD_TILES_WIDE / 4, 0).longitude
    ).toBeCloseTo(90);
    expect(
      toGps(WORLD_TILES_WIDE, 0, -WORLD_TILES_WIDE / 4).latitude
    ).toBeCloseTo(45);
  });

  it('wraps, clamps, and normalizes signed zero', () => {
    expect(
      toGps(WORLD_TILES_WIDE, WORLD_TILES_WIDE * 2, WORLD_TILES_WIDE).longitude
    ).toBe(0);
    expect(toGps(WORLD_TILES_WIDE, 0, WORLD_TILES_WIDE).latitude).toBe(-90);
    expect(toGps(WORLD_TILES_WIDE, -0, 0)).toEqual({
      latitude: 0,
      longitude: 0,
    });
  });

  it('normalizes non-finite coordinates without looping', () => {
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, Infinity)).toBe(0);
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, -Infinity)).toBe(0);
    expect(wrapWorldCoordinate(WORLD_TILES_WIDE, NaN)).toBe(0);
    expect(wrapLongitude(Infinity)).toBe(0);
    expect(wrapLongitude(-Infinity)).toBe(0);
    expect(wrapLongitude(NaN)).toBe(0);
    expect(toGps(0, 1, 1)).toEqual({ latitude: 0, longitude: 0 });
    expect(toGps(Infinity, 1, 1)).toEqual({ latitude: 0, longitude: 0 });
    expect(toGps(WORLD_TILES_WIDE, Infinity, -Infinity)).toEqual({
      latitude: 0,
      longitude: 0,
    });
  });

  it('wraps finite extreme coordinates without repeated subtraction', () => {
    const world = wrapWorldCoordinate(1, Number.MAX_VALUE);
    const longitude = wrapLongitude(Number.MAX_VALUE);

    expect(world).toBeGreaterThanOrEqual(-0.5);
    expect(world).toBeLessThanOrEqual(0.5);
    expect(longitude).toBeGreaterThanOrEqual(LONGITUDE_MIN);
    expect(longitude).toBeLessThanOrEqual(LONGITUDE_MAX);
  });

  it('normalizes non-positive and non-finite world widths (zero fallback)', () => {
    expect(wrapWorldCoordinate(0, 12.5)).toBe(0.5);
    expect(wrapWorldCoordinate(Infinity, 12.5)).toBe(0.5);
    expect(wrapWorldCoordinate(NaN, 12.5)).toBe(0.5);
    expect(wrapWorldCoordinate(-WORLD_TILES_WIDE, 12.5)).toBe(12.5);
    expect(toGps(-WORLD_TILES_WIDE, WORLD_TILES_WIDE / 4, 0)).toEqual({
      latitude: 0,
      longitude: -90,
    });
  });

  it('returns 0 as-is', () => {
    expect(wrapLongitude(0)).toBe(0);
    expect(wrapLongitude(-0)).toBe(0);
  });

  it('returns 90 as-is', () => {
    expect(wrapLongitude(90)).toBe(90);
  });

  it('returns fractional values', () => {
    expect(wrapLongitude(1.234567)).toBe(1.234567);
  });

  it('returns max longitude', () => {
    expect(wrapLongitude(180)).toBe(180);
  });

  it('returns min longitude', () => {
    expect(wrapLongitude(-180)).toBe(-180);
  });

  it('wraps just above max', () => {
    expect(wrapLongitude(nextNum(180))).toBe(nextNum(-180.0));
  });

  it('wraps just below min', () => {
    expect(wrapLongitude(nextNum(-180, false))).toBe(nextNum(180, false));
  });

  it('wraps repeated positive turns', () => {
    expect(wrapLongitude(180 + 360 * 20)).toBe(180);
  });

  it('wraps repeated negative turns', () => {
    expect(wrapLongitude(-180 - 360 * 20)).toBe(-180);
  });
});
