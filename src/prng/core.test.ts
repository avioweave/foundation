import { describe, expect, it } from 'vitest';
import { createRandom } from './core.ts';

describe('prng/core', () => {
  it('returns values in [0, 1)', () => {
    const random = createRandom(12345);
    for (let index = 0; index < 10_000; index += 1) {
      const value = random();
      if (value < 0 || value >= 1) {
        throw new Error(`Value ${value} at index ${index} is outside [0, 1)`);
      }
    }
  });

  it('keeps the same sequence for the same seed', () => {
    const a = createRandom(12345);
    const b = createRandom(12345);

    for (let index = 0; index < 100; index += 1) {
      expect(a()).toBe(b());
    }
  });

  it('normalizes wrapped, negative, and invalid seeds through uint32 coercion', () => {
    const wrapped = createRandom(0x100000000);
    const zeroForWrapped = createRandom(0);
    const negative = createRandom(-1);
    const max = createRandom(0xffffffff);
    const invalid = createRandom(Number.NaN);
    const zeroForInvalid = createRandom(0);

    for (let index = 0; index < 100; index += 1) {
      expect(wrapped()).toBe(zeroForWrapped());
      expect(negative()).toBe(max());
      expect(invalid()).toBe(zeroForInvalid());
    }
  });

  it('coerces fractional and non-finite seeds the same way as uint32 conversion', () => {
    const fractional = createRandom(12.9);
    const truncated = createRandom(12);
    const positiveInfinity = createRandom(Number.POSITIVE_INFINITY);
    const negativeInfinity = createRandom(Number.NEGATIVE_INFINITY);
    const zeroA = createRandom(0);
    const zeroB = createRandom(0);

    for (let index = 0; index < 100; index += 1) {
      expect(fractional()).toBe(truncated());
      expect(positiveInfinity()).toBe(zeroA());
      expect(negativeInfinity()).toBe(zeroB());
    }
  });
});
