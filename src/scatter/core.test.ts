import { describe, expect, it } from 'vitest';
import { planScatter } from './core.ts';

const flat = () => 0;

describe('scatter/core planScatter', () => {
  it('is deterministic: same seed and inputs produce an identical array', () => {
    const options = {
      bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
      spacing: 2,
      sampleHeight: (x: number, z: number) => 0.3 * x + 0.12 * z,
      seed: 937,
      density: 0.8,
      jitter: 0.6,
      scaleRange: [0.5, 1.4] as const,
    };
    const a = planScatter(options);
    const b = planScatter(options);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });

  it('differs for a different seed', () => {
    const options = {
      bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
      spacing: 2,
      sampleHeight: (x: number, z: number) => 0.3 * x + 0.12 * z,
      density: 0.8,
      jitter: 0.6,
    };
    const a = planScatter({ ...options, seed: 1 });
    const b = planScatter({ ...options, seed: 2 });
    expect(a).not.toEqual(b);
  });

  it('preserves world-grid placements across a bounds split (grid mode)', () => {
    const sampleHeight = (x: number, z: number) => x * 0.2 + z;
    const base = { spacing: 2, sampleHeight, seed: 11, elevationBand: [-10, 10] as const };
    const whole = planScatter({ ...base, bounds: { minX: -4, maxX: 4, minZ: -2, maxZ: 2 } });
    const left = planScatter({ ...base, bounds: { minX: -4, maxX: 0, minZ: -2, maxZ: 2 } });
    const right = planScatter({ ...base, bounds: { minX: 0, maxX: 4, minZ: -2, maxZ: 2 } });
    const sortByPosition = (p: { x: number; z: number }) => [p.z, p.x] as const;
    const sorted = (list: typeof whole) =>
      [...list].sort((a, b) => sortByPosition(a)[0] - sortByPosition(b)[0] || sortByPosition(a)[1] - sortByPosition(b)[1]);
    expect(sorted([...left, ...right])).toEqual(sorted(whole));
  });

  it('filters by inclusive elevation band and slope range, matching the central-difference math', () => {
    const rocks = planScatter({
      bounds: { minX: 0, maxX: 4, minZ: 0, maxZ: 4 },
      spacing: 2,
      sampleHeight: (x: number, z: number) => x + z / 2,
      seed: 5,
      elevationBand: [2, 4],
      slopeRange: [1, 1.2],
    });
    expect(rocks.length).toBeGreaterThan(0);
    for (const rock of rocks) {
      expect(rock.y).toBeGreaterThanOrEqual(2);
      expect(rock.y).toBeLessThanOrEqual(4);
      expect(rock.y).toBeCloseTo(rock.x + rock.z / 2, 10);
    }
  });

  it('rejects everything outside the slope range', () => {
    const rocks = planScatter({
      bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
      spacing: 2,
      sampleHeight: flat,
      seed: 9,
      slopeRange: [0.1, Infinity],
    });
    expect(rocks).toEqual([]);
  });

  it('skips cells with non-finite height or gradient samples', () => {
    const rocks = planScatter({
      bounds: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 },
      spacing: 2,
      sampleHeight: (x: number) => (x > 1 ? Number.NaN : 1),
      seed: 3,
    });
    expect(rocks).toEqual([]);
  });

  it('rejects placements inside a circular exclusion zone', () => {
    const withoutZone = planScatter({
      bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
      spacing: 2,
      sampleHeight: flat,
      seed: 42,
    });
    const withZone = planScatter({
      bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
      spacing: 2,
      sampleHeight: flat,
      seed: 42,
      exclusionZones: [{ type: 'circle', x: 10, z: 10, radius: 6 }],
    });
    expect(withZone.length).toBeLessThan(withoutZone.length);
    for (const placement of withZone) {
      expect(Math.hypot(placement.x - 10, placement.z - 10)).toBeGreaterThan(6);
    }
  });

  it('rejects placements inside a polygon exclusion zone', () => {
    const square = {
      type: 'polygon' as const,
      points: [
        { x: 2, z: 2 },
        { x: 8, z: 2 },
        { x: 8, z: 8 },
        { x: 2, z: 8 },
      ],
    };
    const placements = planScatter({
      bounds: { minX: 0, maxX: 12, minZ: 0, maxZ: 12 },
      spacing: 1,
      sampleHeight: flat,
      seed: 7,
      exclusionZones: [square],
    });
    for (const placement of placements) {
      const insideSquare = placement.x > 2 && placement.x < 8 && placement.z > 2 && placement.z < 8;
      expect(insideSquare).toBe(false);
    }
    expect(placements.length).toBeGreaterThan(0);
  });

  it('keeps candidates out at the requested density, deterministically', () => {
    const full = planScatter({
      bounds: { minX: 0, maxX: 40, minZ: 0, maxZ: 40 },
      spacing: 2,
      sampleHeight: flat,
      seed: 17,
      density: 1,
    });
    const sparse = planScatter({
      bounds: { minX: 0, maxX: 40, minZ: 0, maxZ: 40 },
      spacing: 2,
      sampleHeight: flat,
      seed: 17,
      density: 0.4,
    });
    expect(sparse.length).toBeLessThan(full.length);
    expect(sparse.length).toBeGreaterThan(0);
    const repeat = planScatter({
      bounds: { minX: 0, maxX: 40, minZ: 0, maxZ: 40 },
      spacing: 2,
      sampleHeight: flat,
      seed: 17,
      density: 0.4,
    });
    expect(sparse).toEqual(repeat);
  });

  it('keeps jitter within the requested world-unit bound and resamples height', () => {
    const terrain = (x: number, z: number) => 0.1 * x + 0.05 * z;
    const placements = planScatter({
      bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
      spacing: 2,
      sampleHeight: terrain,
      seed: 23,
      jitter: 0.6,
    });
    expect(placements.length).toBeGreaterThan(0);
    for (const placement of placements) {
      const gridX = Math.round(placement.x / 2 - 0.5) + 0.5;
      expect(Math.abs(placement.x - gridX * 2)).toBeLessThanOrEqual(0.6 + 1e-9);
      expect(placement.y).toBeCloseTo(terrain(placement.x, placement.z), 9);
    }
  });

  it('draws scale from scaleRange and can disable rotation jitter', () => {
    const placements = planScatter({
      bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
      spacing: 2,
      sampleHeight: flat,
      seed: 3,
      scaleRange: [0.5, 1.5],
      rotationJitter: false,
    });
    expect(placements.length).toBeGreaterThan(0);
    for (const placement of placements) {
      expect(placement.scale).toBeGreaterThanOrEqual(0.5);
      expect(placement.scale).toBeLessThanOrEqual(1.5);
      expect(placement.rotationY).toBe(0);
    }
  });

  it('is deterministic in poisson mode and respects minDistance (spacing)', () => {
    const options = {
      bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
      spacing: 2,
      sampleHeight: flat,
      seed: 61,
      mode: 'poisson' as const,
    };
    const a = planScatter(options);
    const b = planScatter(options);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) {
        expect(Math.hypot(a[i]!.x - a[j]!.x, a[i]!.z - a[j]!.z)).toBeGreaterThanOrEqual(2 - 1e-9);
      }
    }
  });

  it('rejects invalid configuration', () => {
    const base = { bounds: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, sampleHeight: flat, seed: 1 };
    expect(() => planScatter({ ...base, spacing: 0 })).toThrow(RangeError);
    expect(() => planScatter({ ...base, spacing: 2, slopeRange: [2, 1] })).toThrow(RangeError);
    expect(() => planScatter({ ...base, spacing: 2, density: 1.5 })).toThrow(RangeError);
    expect(() => planScatter({ ...base, spacing: 2, jitter: -1 })).toThrow(RangeError);
    expect(() => planScatter({ ...base, spacing: 2, scaleRange: [0, 1] })).toThrow(RangeError);
    // @ts-expect-error exercising runtime validation of an unsupported mode
    expect(() => planScatter({ ...base, spacing: 2, mode: 'nope' })).toThrow(RangeError);
    expect(() =>
      planScatter({ bounds: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, spacing: 2, sampleHeight: flat, seed: Number.NaN })
    ).toThrow(RangeError);
  });
});
