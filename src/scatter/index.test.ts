import { describe, expect, it } from 'vitest';
import { planScatter } from './core.ts';
import * as scatterIndex from './index.ts';

describe('scatter/index', () => {
  it('re-exports planScatter', () => {
    expect(scatterIndex.planScatter).toBe(planScatter);
  });
});
