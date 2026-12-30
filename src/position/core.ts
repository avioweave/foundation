import { clamp } from '../math/core.ts';
import type { GpsLike } from './types.ts';

export const LONGITUDE_MAX = 180;
export const LONGITUDE_MIN = -LONGITUDE_MAX;
export const LONGITUDE_RANGE = LONGITUDE_MAX - LONGITUDE_MIN;
export const LATITUDE_MAX = 90;
export const LATITUDE_MIN = -LATITUDE_MAX;

export function snapWorldCoordinate(value: number): number {
  return Math.round(value);
}

export function wrapWorldCoordinate(
  worldTilesWide: number,
  value: number
): number {
  if (!Number.isFinite(value)) return 0;

  const range = Number.isFinite(worldTilesWide)
    ? Math.max(1, Math.abs(worldTilesWide) || 1)
    : 1;
  const halfRange = range / 2;
  value %= range;
  if (value > halfRange) value -= range;
  if (value < -halfRange) value += range;
  return value || 0;
}

export function wrapLongitude(longitude: number): number {
  if (!Number.isFinite(longitude)) return 0;

  longitude %= LONGITUDE_RANGE;
  if (longitude > LONGITUDE_MAX) longitude -= LONGITUDE_RANGE;
  if (longitude < LONGITUDE_MIN) longitude += LONGITUDE_RANGE;
  return longitude || 0;
}

export function toGps(worldTilesWide: number, x: number, y: number): GpsLike {
  if (!Number.isFinite(worldTilesWide) || worldTilesWide === 0) {
    return { latitude: 0, longitude: 0 };
  }

  const longitude = wrapLongitude(
    ((Number.isFinite(x) ? x : 0) / worldTilesWide) * LONGITUDE_RANGE
  );
  const latitude = clamp(
    (-(Number.isFinite(y) ? y : 0) / worldTilesWide) * LONGITUDE_MAX,
    LATITUDE_MIN,
    LATITUDE_MAX
  );
  return {
    latitude: Object.is(latitude, -0) ? 0 : latitude,
    longitude,
  };
}
