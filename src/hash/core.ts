import { UINT32_GOLDEN_RATIO, UINT32_RANGE } from '../constants.ts';
import type { HashSeed, HashSeedInput } from './types.ts';

// Uses 32-bit FNV-1a style byte mixing constants derived from the Fowler,
// Noll, and Vo hash family, adapted here for deterministic seed composition.
const FNV_OFFSET_BASIS = 2166136261;
const FNV_PRIME = 16777619;
const HASH_LABEL_CACHE_LIMIT = 4096;
const registeredHashLabels = new Map<string, number>();

export function createHashSeed(seed: number): HashSeed {
  return seed >>> 0;
}

export function mixHashCharacter(hash: number, charCode: number): number {
  hash ^= charCode;
  return Math.imul(hash, FNV_PRIME);
}

export function mixHashNumber(hash: number, value: number): number {
  let normalized = Number.isFinite(value) ? Math.trunc(value) : 0;
  hash = mixHashCharacter(hash, normalized & 255);
  normalized >>= 8;
  hash = mixHashCharacter(hash, normalized & 255);
  normalized >>= 8;
  hash = mixHashCharacter(hash, normalized & 255);
  normalized >>= 8;
  return mixHashCharacter(hash, normalized & 255);
}

export function appendHashSeedNumber(
  seedHash: HashSeed,
  value: number
): HashSeed {
  return mixHashNumber((seedHash + UINT32_GOLDEN_RATIO) >>> 0, value);
}

export function appendHashSeedLabel(
  seedHash: HashSeed,
  labelHash: number
): HashSeed {
  return appendHashSeedNumber(seedHash, labelHash);
}

export function appendHashSeedPart(
  seedHash: HashSeed,
  value: number
): HashSeed {
  return appendHashSeedNumber(seedHash, value);
}

export function registerHashLabel(label: string): number {
  const cached = registeredHashLabels.get(label);
  if (cached !== undefined) {
    return cached;
  }

  let hash = FNV_OFFSET_BASIS;
  for (let index = 0; index < label.length; index += 1) {
    hash = mixHashCharacter(hash, label.charCodeAt(index));
  }

  const normalizedHash = hash >>> 0;
  registeredHashLabels.set(label, normalizedHash);
  if (registeredHashLabels.size > HASH_LABEL_CACHE_LIMIT) {
    const oldest = registeredHashLabels.keys().next().value;
    registeredHashLabels.delete(oldest!);
  }
  return normalizedHash;
}

export function registerHashLabels<const TLabels extends readonly string[]>(
  labels: TLabels
): Record<TLabels[number], number> {
  const hashes = {} as Record<TLabels[number], number>;
  for (const label of labels) {
    hashes[label as TLabels[number]] = registerHashLabel(label);
  }
  return hashes;
}

export function registerHashSeed(label: string): HashSeed {
  return registerHashLabel(label);
}

export function registerHashSeeds<const TLabels extends readonly string[]>(
  labels: TLabels
): Record<TLabels[number], HashSeed> {
  return registerHashLabels(labels);
}

export function resolveHashSeed(seed: HashSeed): HashSeed {
  return createHashSeed(seed);
}

export function resolveHashSeedInput(seed: HashSeedInput): HashSeed {
  if (typeof seed === 'number') {
    return resolveHashSeed(seed);
  }

  if (typeof seed === 'string') {
    return registerHashSeed(seed);
  }

  return resolveHashSeed(seed);
}

export function normalizeHash(hash: number): number {
  return (hash >>> 0) / UINT32_RANGE;
}

// Prefer hashing for random-access lookups keyed by coordinates or labels.
// If a hot loop needs many follow-on samples from one coordinate-derived seed,
// hash once, then feed the hashed seed into createRandom().
export function hash2DWithSeed(seedHash: number, x: number, y: number): number {
  let hash = appendHashSeedNumber(seedHash, x);
  hash = appendHashSeedNumber(hash, y);
  return normalizeHash(hash);
}

export function hash2D(seedHash: HashSeed, x: number, y: number): number {
  return hash2DWithSeed(seedHash, x, y);
}
