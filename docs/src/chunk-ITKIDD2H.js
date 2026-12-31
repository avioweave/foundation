import {
  appendHashSeedNumber,
  normalizeHash
} from "./chunk-E5FAFDN4.js";
import {
  fract,
  lerp,
  smoothstep
} from "./chunk-S66FVCB7.js";

// src/noise/core.ts
function normalizePositiveInteger(value, fallback) {
  if (value === void 0 || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(1, Math.trunc(value));
}
function normalizeFiniteNumber(value, fallback) {
  return value !== void 0 && Number.isFinite(value) ? value : fallback;
}
function sampleValueNoiseCorners(seedHash, x0, x1, y0, y1) {
  const seedX0 = appendHashSeedNumber(seedHash, x0);
  const seedX1 = appendHashSeedNumber(seedHash, x1);
  return {
    v00: normalizeHash(appendHashSeedNumber(seedX0, y0)),
    v10: normalizeHash(appendHashSeedNumber(seedX1, y0)),
    v01: normalizeHash(appendHashSeedNumber(seedX0, y1)),
    v11: normalizeHash(appendHashSeedNumber(seedX1, y1))
  };
}
function wrapTileCoordinate(value, size) {
  return (value % size + size) % size;
}
function valueNoise2D(seedHash, x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const tx = smoothstep(0, 1, fract(x));
  const ty = smoothstep(0, 1, fract(y));
  const { v00, v10, v01, v11 } = sampleValueNoiseCorners(
    seedHash,
    x0,
    x1,
    y0,
    y1
  );
  const a = lerp(v00, v10, tx);
  const b = lerp(v01, v11, tx);
  return lerp(a, b, ty);
}
function signedValueNoise2D(seedHash, x, y) {
  return valueNoise2D(seedHash, x, y) * 2 - 1;
}
function tileableValueNoise2D(seedHash, x, y, options) {
  const width = normalizePositiveInteger(options.width, 1);
  const height = normalizePositiveInteger(options.height, 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const tx = smoothstep(0, 1, fract(x));
  const ty = smoothstep(0, 1, fract(y));
  const { v00, v10, v01, v11 } = sampleValueNoiseCorners(
    seedHash,
    wrapTileCoordinate(x0, width),
    wrapTileCoordinate(x1, width),
    wrapTileCoordinate(y0, height),
    wrapTileCoordinate(y1, height)
  );
  const a = lerp(v00, v10, tx);
  const b = lerp(v01, v11, tx);
  return lerp(a, b, ty);
}
function octaveNoise2D(seedHash, x, y, options = {}) {
  return accumulateOctaveNoise(seedHash, x, y, options, valueNoise2D);
}
function fbmNoise2D(seedHash, x, y, options = {}) {
  return octaveNoise2D(seedHash, x, y, options);
}
function signedFbmNoise2D(seedHash, x, y, options = {}) {
  return fbmNoise2D(seedHash, x, y, options) * 2 - 1;
}
function turbulenceNoise2D(seedHash, x, y, options = {}) {
  return accumulateOctaveNoise(seedHash, x, y, options, sampleTurbulenceValue);
}
function accumulateOctaveNoise(seedHash, x, y, options, sample) {
  const octaves = normalizePositiveInteger(options.octaves, 4);
  const persistence = options.persistence ?? 0.5;
  const lacunarity = options.lacunarity ?? 2;
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  let normalizer = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += sample(seedHash, x * frequency, y * frequency) * amplitude;
    normalizer += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }
  return total / normalizer;
}
function sampleTurbulenceValue(seedHash, x, y) {
  return Math.abs(signedValueNoise2D(seedHash, x, y));
}
function billowNoise2D(seedHash, x, y, options = {}) {
  return turbulenceNoise2D(seedHash, x, y, options) * 2 - 1;
}
function ridgedNoise2D(seedHash, x, y, options = {}) {
  return 1 - Math.abs(octaveNoise2D(seedHash, x, y, options) * 2 - 1);
}
function domainWarpNoise2D(seedHash, x, y, options = {}) {
  const warpAmplitude = normalizeFiniteNumber(options.warpAmplitude, 0.5);
  const warpFrequency = normalizeFiniteNumber(options.warpFrequency, 1);
  const warpX = signedFbmNoise2D(
    seedHash + 1,
    x * warpFrequency,
    y * warpFrequency,
    options
  );
  const warpY = signedFbmNoise2D(
    seedHash + 2,
    x * warpFrequency,
    y * warpFrequency,
    options
  );
  return fbmNoise2D(
    seedHash,
    x + warpX * warpAmplitude,
    y + warpY * warpAmplitude,
    options
  );
}

export {
  valueNoise2D,
  signedValueNoise2D,
  tileableValueNoise2D,
  octaveNoise2D,
  fbmNoise2D,
  signedFbmNoise2D,
  turbulenceNoise2D,
  billowNoise2D,
  ridgedNoise2D,
  domainWarpNoise2D
};
