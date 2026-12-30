import { describe, expect, it } from 'vitest';
import { createRandom } from './core.ts';
import {
  computeChiSquared,
  computeSerialCorrelation,
  toBucketIndex,
  toUint32Key,
} from '../internal/quality-metrics.ts';

const PRNG_QUALITY_SEEDS = [0, 1, 0x1234abcd, 0xffffffff];
const PRNG_SAMPLE_COUNT = 100_000;
const PRNG_BUCKET_COUNT = 256;

describe('prng/core quality', () => {
  it('keeps collisions absent and bucket counts statistically reasonable', () => {
    for (const seed of PRNG_QUALITY_SEEDS) {
      const random = createRandom(seed);
      const seen = new Set<number>();
      const buckets = Array.from({ length: PRNG_BUCKET_COUNT }, () => 0);

      for (let index = 0; index < PRNG_SAMPLE_COUNT; index += 1) {
        const value = random();
        const key = toUint32Key(value);
        const bucketIndex = toBucketIndex(value, PRNG_BUCKET_COUNT);
        const bucket = buckets[bucketIndex];

        expect(seen.has(key)).toBe(false);
        seen.add(key);

        if (bucket === undefined) {
          throw new Error(`Missing PRNG bucket ${bucketIndex}`);
        }

        buckets[bucketIndex] = bucket + 1;
      }

      expect(seen.size).toBe(PRNG_SAMPLE_COUNT);
      expect(
        computeChiSquared(buckets, PRNG_SAMPLE_COUNT / PRNG_BUCKET_COUNT)
      ).toBeLessThan(320);
      expect(Math.min(...buckets)).toBeGreaterThan(300);
      expect(Math.max(...buckets)).toBeLessThan(500);
    }
  });

  it('keeps adjacent outputs weakly correlated and bit counts balanced', () => {
    for (const seed of PRNG_QUALITY_SEEDS) {
      const random = createRandom(seed);
      const bitCounts = Array.from({ length: 32 }, () => 0);
      let previous = random();
      let consecutiveRepeats = 0;
      let sumX = 0;
      let sumY = 0;
      let sumXX = 0;
      let sumYY = 0;
      let sumXY = 0;

      for (let index = 1; index < PRNG_SAMPLE_COUNT; index += 1) {
        const value = random();
        const key = toUint32Key(value);

        if (value === previous) {
          consecutiveRepeats += 1;
        }

        for (let bit = 0; bit < 32; bit += 1) {
          const bitCount = bitCounts[bit];

          if (bitCount === undefined) {
            throw new Error(`Missing bit counter ${bit}`);
          }

          bitCounts[bit] = bitCount + ((key >>> bit) & 1);
        }

        sumX += previous;
        sumY += value;
        sumXX += previous * previous;
        sumYY += value * value;
        sumXY += previous * value;
        previous = value;
      }

      const correlation = computeSerialCorrelation(
        PRNG_SAMPLE_COUNT - 1,
        sumX,
        sumY,
        sumXX,
        sumYY,
        sumXY
      );
      const minBitRatio = Math.min(...bitCounts) / (PRNG_SAMPLE_COUNT - 1);
      const maxBitRatio = Math.max(...bitCounts) / (PRNG_SAMPLE_COUNT - 1);

      expect(consecutiveRepeats).toBe(0);
      expect(Math.abs(correlation)).toBeLessThan(0.02);
      expect(minBitRatio).toBeGreaterThan(0.49);
      expect(maxBitRatio).toBeLessThan(0.51);
    }
  });
});
