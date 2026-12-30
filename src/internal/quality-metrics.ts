export function toUint32Key(value: number): number {
  return Math.floor(value * 0x100000000);
}

export function toBucketIndex(value: number, bucketCount: number): number {
  return Math.min(bucketCount - 1, Math.floor(value * bucketCount));
}

export function computeChiSquared(
  observed: readonly number[],
  expected: number
): number {
  return observed.reduce(
    (sum, count) => sum + (count - expected) ** 2 / expected,
    0
  );
}

export function computeObservedChiSquared(
  observed: readonly number[],
  sampleCount: number
): number | null {
  if (sampleCount === 0 || observed.length === 0) {
    return null;
  }

  const expected = sampleCount / observed.length;
  if (expected <= 0) {
    return null;
  }

  return computeChiSquared(observed, expected);
}

export function countFlippedBits(value: number): number {
  let remaining = value >>> 0;
  let count = 0;

  while (remaining !== 0) {
    remaining &= remaining - 1;
    count += 1;
  }

  return count;
}

export function computeSerialCorrelation(
  sampleCount: number,
  sumX: number,
  sumY: number,
  sumXX: number,
  sumYY: number,
  sumXY: number
): number {
  const meanX = sumX / sampleCount;
  const meanY = sumY / sampleCount;
  const varianceX = sumXX / sampleCount - meanX * meanX;
  const varianceY = sumYY / sampleCount - meanY * meanY;
  const covariance = sumXY / sampleCount - meanX * meanY;

  return covariance / Math.sqrt(varianceX * varianceY);
}

export function computeFiniteSerialCorrelation(
  sampleCount: number,
  sumX: number,
  sumY: number,
  sumXX: number,
  sumYY: number,
  sumXY: number
): number | null {
  if (sampleCount < 2) {
    return null;
  }

  const correlation = computeSerialCorrelation(
    sampleCount,
    sumX,
    sumY,
    sumXX,
    sumYY,
    sumXY
  );
  return Number.isFinite(correlation) ? correlation : null;
}
