import { describe, expect, it } from 'vitest';
import { hash2DWithSeed } from './core.ts';
import {
  computeChiSquared,
  countFlippedBits,
  toBucketIndex,
  toUint32Key,
} from '../internal/quality-metrics.ts';

const HASH_QUALITY_SEEDS = [0, 1, 0x1234abcd, 0xffffffff];
const HASH_GRID_SIZE = 256;
const HASH_BUCKET_COUNT = 256;
const HASH_SAMPLE_COUNT = HASH_GRID_SIZE * HASH_GRID_SIZE;

describe('hash/core quality', () => {
  it('avoids collisions and keeps bucket counts uniform across representative seeds', () => {
    for (const seed of HASH_QUALITY_SEEDS) {
      const seen = new Set<number>();
      const buckets = Array.from({ length: HASH_BUCKET_COUNT }, () => 0);

      for (let y = 0; y < HASH_GRID_SIZE; y += 1) {
        for (let x = 0; x < HASH_GRID_SIZE; x += 1) {
          const value = hash2DWithSeed(seed, x, y);
          const key = toUint32Key(value);
          const bucketIndex = toBucketIndex(value, HASH_BUCKET_COUNT);
          const bucket = buckets[bucketIndex];

          expect(seen.has(key)).toBe(false);
          seen.add(key);

          if (bucket === undefined) {
            throw new Error(`Missing hash bucket ${bucketIndex}`);
          }

          buckets[bucketIndex] = bucket + 1;
        }
      }

      expect(seen.size).toBe(HASH_SAMPLE_COUNT);
      expect(
        computeChiSquared(buckets, HASH_SAMPLE_COUNT / HASH_BUCKET_COUNT)
      ).toBeLessThan(40);
      expect(Math.min(...buckets)).toBeGreaterThan(235);
      expect(Math.max(...buckets)).toBeLessThan(280);
    }
  });

  it('changes many output bits when adjacent coordinates change', () => {
    for (const seed of HASH_QUALITY_SEEDS) {
      let flippedBits = 0;
      let pairCount = 0;

      for (let y = 0; y < HASH_GRID_SIZE; y += 1) {
        for (let x = 0; x < HASH_GRID_SIZE - 1; x += 1) {
          const current = toUint32Key(hash2DWithSeed(seed, x, y));
          const next = toUint32Key(hash2DWithSeed(seed, x + 1, y));

          flippedBits += countFlippedBits(current ^ next);
          pairCount += 1;
        }
      }

      expect(flippedBits / pairCount).toBeGreaterThan(15);
    }
  });
});
