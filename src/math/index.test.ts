import { describe, expect, it } from 'vitest';
import * as math from './index.ts';
import { clamp, wrapRadians } from './core.ts';

describe('math/index', () => {
  it('re-exports the math helpers', () => {
    expect(math.clamp).toBe(clamp);
    expect(math.wrapRadians).toBe(wrapRadians);
    expect(math.wrapRadians(Math.PI * 2 + 0.25)).toBeCloseTo(0.25);
  });
});
