import { describe, expectTypeOf, it } from 'vitest';
import type { HashSeed, HashSeedInput } from './types.ts';

describe('hash/types', () => {
  it('defines hash seeds as numbers', () => {
    expectTypeOf<HashSeed>().toEqualTypeOf<number>();
  });

  it('accepts either a numeric seed or a string label', () => {
    expectTypeOf<HashSeedInput>().toEqualTypeOf<number | string>();
  });
});
