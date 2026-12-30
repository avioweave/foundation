import { appendHashSeedNumber, normalizeHash } from '../hash/core.ts';
import { fract, lerp, smoothstep } from '../math/core.ts';

// Standard value-noise lattice interpolation with simple fBm and ridge shaping.
export type Noise2DOptions = {
  octaves?: number;
  persistence?: number;
  lacunarity?: number;
};

export type DomainWarp2DOptions = Noise2DOptions & {
  warpAmplitude?: number;
  warpFrequency?: number;
};

export type TileableNoise2DOptions = {
  width: number;
  height: number;
};

function normalizePositiveInteger(value: number | undefined, fallback: number) {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(1, Math.trunc(value));
}

function normalizeFiniteNumber(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

function sampleValueNoiseCorners(
  seedHash: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number
) {
  // Shared lattice corners must stay random-access stable across neighboring
  // cells, so this cannot collapse to one PRNG stream per cell. Reuse the
  // x-mixed partial seeds instead to avoid repeated hash setup work.
  const seedX0 = appendHashSeedNumber(seedHash, x0);
  const seedX1 = appendHashSeedNumber(seedHash, x1);

  return {
    v00: normalizeHash(appendHashSeedNumber(seedX0, y0)),
    v10: normalizeHash(appendHashSeedNumber(seedX1, y0)),
    v01: normalizeHash(appendHashSeedNumber(seedX0, y1)),
    v11: normalizeHash(appendHashSeedNumber(seedX1, y1)),
  };
}

function wrapTileCoordinate(value: number, size: number): number {
  return ((value % size) + size) % size;
}

type OctaveAccumulatorSample = (
  seedHash: number,
  x: number,
  y: number
) => number;

export function valueNoise2D(seedHash: number, x: number, y: number): number {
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

export function signedValueNoise2D(
  seedHash: number,
  x: number,
  y: number
): number {
  return valueNoise2D(seedHash, x, y) * 2 - 1;
}

export function tileableValueNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: TileableNoise2DOptions
): number {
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

export function octaveNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
) {
  return accumulateOctaveNoise(seedHash, x, y, options, valueNoise2D);
}

export function fbmNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
) {
  return octaveNoise2D(seedHash, x, y, options);
}

export function signedFbmNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
): number {
  return fbmNoise2D(seedHash, x, y, options) * 2 - 1;
}

export function turbulenceNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
) {
  return accumulateOctaveNoise(seedHash, x, y, options, sampleTurbulenceValue);
}

function accumulateOctaveNoise(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions,
  sample: OctaveAccumulatorSample
) {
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

function sampleTurbulenceValue(seedHash: number, x: number, y: number): number {
  return Math.abs(signedValueNoise2D(seedHash, x, y));
}

export function billowNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
): number {
  return turbulenceNoise2D(seedHash, x, y, options) * 2 - 1;
}

export function ridgedNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: Noise2DOptions = {}
) {
  return 1 - Math.abs(octaveNoise2D(seedHash, x, y, options) * 2 - 1);
}

export function domainWarpNoise2D(
  seedHash: number,
  x: number,
  y: number,
  options: DomainWarp2DOptions = {}
): number {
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
