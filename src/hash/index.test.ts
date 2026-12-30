import { describe, expect, it } from 'vitest';
import * as hash from './index.ts';
import { hash2D, registerHashSeed } from './core.ts';

describe('hash/index', () => {
  it('re-exports the hash helpers', () => {
    expect(hash.hash2D).toBe(hash2D);
    expect(hash.registerHashSeed).toBe(registerHashSeed);
    expect(hash.hash2D(123, 4, 5)).toBe(hash2D(123, 4, 5));
  });
});
