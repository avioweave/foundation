import {
  clamp
} from "./chunk-S66FVCB7.js";

// src/position/core.ts
var LONGITUDE_MAX = 180;
var LONGITUDE_MIN = -LONGITUDE_MAX;
var LONGITUDE_RANGE = LONGITUDE_MAX - LONGITUDE_MIN;
var LATITUDE_MAX = 90;
var LATITUDE_MIN = -LATITUDE_MAX;
function snapWorldCoordinate(value) {
  return Math.round(value);
}
function wrapWorldCoordinate(worldTilesWide, value) {
  if (!Number.isFinite(value)) return 0;
  const range = Number.isFinite(worldTilesWide) ? Math.max(1, Math.abs(worldTilesWide) || 1) : 1;
  const halfRange = range / 2;
  value %= range;
  if (value > halfRange) value -= range;
  if (value < -halfRange) value += range;
  return value || 0;
}
function wrapLongitude(longitude) {
  if (!Number.isFinite(longitude)) return 0;
  longitude %= LONGITUDE_RANGE;
  if (longitude > LONGITUDE_MAX) longitude -= LONGITUDE_RANGE;
  if (longitude < LONGITUDE_MIN) longitude += LONGITUDE_RANGE;
  return longitude || 0;
}
function toGps(worldTilesWide, x, y) {
  if (!Number.isFinite(worldTilesWide) || worldTilesWide === 0) {
    return { latitude: 0, longitude: 0 };
  }
  const longitude = wrapLongitude(
    (Number.isFinite(x) ? x : 0) / worldTilesWide * LONGITUDE_RANGE
  );
  const latitude = clamp(
    -(Number.isFinite(y) ? y : 0) / worldTilesWide * LONGITUDE_MAX,
    LATITUDE_MIN,
    LATITUDE_MAX
  );
  return {
    latitude: Object.is(latitude, -0) ? 0 : latitude,
    longitude
  };
}

export {
  LONGITUDE_MAX,
  LONGITUDE_MIN,
  LONGITUDE_RANGE,
  LATITUDE_MAX,
  LATITUDE_MIN,
  snapWorldCoordinate,
  wrapWorldCoordinate,
  wrapLongitude,
  toGps
};
