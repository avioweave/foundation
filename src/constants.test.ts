import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, UINT32_RANGE } from './constants.ts';

describe('constants', () => {
  it('exports the stable chunk size', () => {
    expect(CHUNK_SIZE).toBe(32);
  });

  it('exports the uint32 numeric range', () => {
    expect(UINT32_RANGE).toBe(2 ** 32);
  });
});
