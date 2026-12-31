import { describe, expect, it } from 'vitest';
import * as root from './index.ts';
import { CHUNK_SIZE } from './constants.ts';
import { hash2D } from './hash/core.ts';
import { wrapRadians } from './math/core.ts';
import { valueNoise2D } from './noise/core.ts';
import { toGps } from './position/core.ts';
import { createRandom } from './prng/core.ts';
import { planScatter } from './scatter/core.ts';
import { voronoiCells } from './voronoi/core.ts';

describe('index', () => {
  it('re-exports the family-wide helpers from one entry point', () => {
    expect(root.CHUNK_SIZE).toBe(CHUNK_SIZE);
    expect(root.hash2D).toBe(hash2D);
    expect(root.normalizeAngle).toBe(wrapRadians);
    expect(root.valueNoise2D).toBe(valueNoise2D);
    expect(root.toGps).toBe(toGps);
    expect(root.createRandom).toBe(createRandom);
    expect(root.planScatter).toBe(planScatter);
    expect(root.voronoiCells).toBe(voronoiCells);
  });
});
