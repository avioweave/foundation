import { describe, expect, it } from 'vitest';
import * as noise from './index.ts';
import { valueNoise2D } from './core.ts';

describe('noise/index', () => {
  it('re-exports the noise helpers', () => {
    expect(noise.valueNoise2D).toBe(valueNoise2D);
    expect(noise.valueNoise2D(123, 1.5, 2.5)).toBe(valueNoise2D(123, 1.5, 2.5));
  });
});
