import { describe, expect, it } from 'vitest';
import {
  computeChiSquared,
  computeFiniteSerialCorrelation,
  computeObservedChiSquared,
  computeSerialCorrelation,
  countFlippedBits,
  toBucketIndex,
  toUint32Key,
} from './quality-metrics.ts';

describe('internal/quality-metrics', () => {
  it('maps normalized values to uint32 keys and bucket indexes', () => {
    expect(toUint32Key(0)).toBe(0);
    expect(toUint32Key(0.5)).toBe(0x80000000);
    expect(toUint32Key(1 - Number.EPSILON / 2)).toBeLessThanOrEqual(0xffffffff);
    expect(toBucketIndex(0, 256)).toBe(0);
    expect(toBucketIndex(0.5, 256)).toBe(128);
    expect(toBucketIndex(1, 256)).toBe(255);
  });

  it('computes chi-squared and flipped-bit counts', () => {
    expect(computeChiSquared([5, 5, 5, 5], 5)).toBe(0);
    expect(computeChiSquared([4, 6, 5, 5], 5)).toBeCloseTo(0.4);
    expect(computeObservedChiSquared([5, 5, 5, 5], 20)).toBe(0);
    expect(computeObservedChiSquared([], 20)).toBeNull();
    expect(computeObservedChiSquared([1, 2, 3], 0)).toBeNull();
    // Invalid negative sample counts must not produce a non-finite statistic.
    expect(computeObservedChiSquared([1, 2, 3], -1)).toBeNull();
    expect(countFlippedBits(0)).toBe(0);
    expect(countFlippedBits(0b1011)).toBe(3);
  });

  it('computes serial correlation from summary statistics', () => {
    const series = [0.1, 0.3, 0.2, 0.8];
    let sumX = 0;
    let sumY = 0;
    let sumXX = 0;
    let sumYY = 0;
    let sumXY = 0;

    for (let index = 1; index < series.length; index += 1) {
      const previous = series[index - 1]!;
      const current = series[index]!;
      sumX += previous;
      sumY += current;
      sumXX += previous * previous;
      sumYY += current * current;
      sumXY += previous * current;
    }

    expect(
      computeSerialCorrelation(
        series.length - 1,
        sumX,
        sumY,
        sumXX,
        sumYY,
        sumXY
      )
    ).toBeCloseTo(-0.1555427542);
    expect(
      computeFiniteSerialCorrelation(
        series.length - 1,
        sumX,
        sumY,
        sumXX,
        sumYY,
        sumXY
      )
    ).toBeCloseTo(-0.1555427542);
    expect(computeFiniteSerialCorrelation(1, 1, 1, 1, 1, 1)).toBeNull();
  });

  it('returns null when a constant series has no correlation variance', () => {
    // Two identical adjacent samples have zero variance, so correlation is 0 / 0.
    expect(computeFiniteSerialCorrelation(2, 2, 2, 2, 2, 2)).toBeNull();
  });
});
