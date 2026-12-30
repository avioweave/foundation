import { describe, expect, it } from 'vitest';
import {
  appendHashSeedLabel,
  appendHashSeedNumber,
  appendHashSeedPart,
  createHashSeed,
  hash2D,
  hash2DWithSeed,
  mixHashCharacter,
  mixHashNumber,
  normalizeHash,
  registerHashLabel,
  registerHashLabels,
  registerHashSeed,
  registerHashSeeds,
  resolveHashSeed,
  resolveHashSeedInput,
} from './core.ts';

describe('hash/core', () => {
  it('normalizes hashes into the 0..1 uint32 range', () => {
    expect(normalizeHash(0)).toBe(0);
    expect(normalizeHash(0xffffffff)).toBe(0xffffffff / 2 ** 32);
    expect(normalizeHash(2 ** 32)).toBe(0);
    expect(normalizeHash(-1)).toBe(0xffffffff / 2 ** 32);
  });

  it('hashes x and y with the provided seed deterministically', () => {
    expect(hash2DWithSeed(123, 4, 9)).toBe(hash2DWithSeed(123, 4, 9));
    expect(hash2DWithSeed(123, 4, 9)).not.toBe(hash2DWithSeed(123, 5, 9));
    expect(hash2DWithSeed(123, 4, 9)).not.toBe(hash2DWithSeed(124, 4, 9));
  });

  it('delegates hashing to hash2DWithSeed', () => {
    expect(hash2D(321, -2, 7)).toBe(hash2DWithSeed(321, -2, 7));
  });

  it('normalizes seeds to uint32 values', () => {
    expect(createHashSeed(0)).toBe(0);
    expect(createHashSeed(0x100000000)).toBe(0);
    expect(createHashSeed(-1)).toBe(0xffffffff);
    expect(createHashSeed(12.9)).toBe(12);
    expect(createHashSeed(Number.NaN)).toBe(0);
    expect(createHashSeed(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('mixes a character code into a hash deterministically', () => {
    expect(mixHashCharacter(2166136261, 97)).toBe(
      mixHashCharacter(2166136261, 97)
    );
    expect(mixHashCharacter(2166136261, 97)).not.toBe(
      mixHashCharacter(2166136261, 98)
    );
  });

  it('normalizes and mixes numeric values deterministically', () => {
    expect(mixHashNumber(123, 456.9)).toBe(mixHashNumber(123, 456));
    expect(mixHashNumber(123, Number.NaN)).toBe(mixHashNumber(123, 0));
    expect(mixHashNumber(123, Number.POSITIVE_INFINITY)).toBe(
      mixHashNumber(123, 0)
    );
    expect(mixHashNumber(123, -0)).toBe(mixHashNumber(123, 0));
    expect(mixHashNumber(123, 2 ** 32 + 7)).toBe(mixHashNumber(123, 7));
  });

  it('composes numeric seed parts deterministically', () => {
    expect(appendHashSeedNumber(123, 456)).toBe(appendHashSeedNumber(123, 456));
    expect(appendHashSeedNumber(123, 456.9)).toBe(
      appendHashSeedNumber(123, 456)
    );
    expect(appendHashSeedNumber(123, 456)).not.toBe(
      appendHashSeedNumber(123, 457)
    );
    expect(appendHashSeedNumber(123, -456)).not.toBe(
      appendHashSeedNumber(123, 456)
    );
  });

  it('delegates label composition to numeric seed composition', () => {
    expect(appendHashSeedLabel(123, 456)).toBe(appendHashSeedNumber(123, 456));
  });

  it('delegates part composition to the numeric append helper', () => {
    expect(appendHashSeedPart(123, -14)).toBe(appendHashSeedNumber(123, -14));
  });

  it('keeps label registration deterministic', () => {
    expect(registerHashLabel('seed')).toBe(registerHashLabel('seed'));
    expect(registerHashLabel('seed')).not.toBe(registerHashLabel('river'));
  });

  it('evicts older cached labels after the cache limit is exceeded', () => {
    const original = registerHashLabel('oldest-label');

    for (let index = 0; index < 5000; index += 1) {
      registerHashLabel(`label-${index}`);
    }

    expect(registerHashLabel('oldest-label')).toBe(original);
  });

  it('registers hash labels as a keyed record', () => {
    const labels = registerHashLabels(['north', 'south'] as const);

    expect(labels.north).toBe(registerHashLabel('north'));
    expect(labels.south).toBe(registerHashLabel('south'));
  });

  it('aliases registerHashLabel for seed names', () => {
    expect(registerHashSeed('weather-front')).toBe(
      registerHashLabel('weather-front')
    );
  });

  it('registers seed groups through the shared label cache', () => {
    const labels = registerHashSeeds(['north', 'south'] as const);

    expect(labels.north).toBe(registerHashSeed('north'));
    expect(labels.south).toBe(registerHashSeed('south'));
  });

  it('normalizes numeric seeds through createHashSeed', () => {
    expect(resolveHashSeed(0x100000000)).toBe(createHashSeed(0x100000000));
    expect(resolveHashSeed(-1)).toBe(createHashSeed(-1));
  });

  it('normalizes numeric and string inputs through one boundary', () => {
    expect(resolveHashSeedInput(0x100000000)).toBe(
      resolveHashSeed(0x100000000)
    );
    expect(resolveHashSeedInput('weather-front')).toBe(
      registerHashSeed('weather-front')
    );
  });

  it('coerces unexpected runtime values through numeric seed normalization', () => {
    expect(Reflect.apply(resolveHashSeedInput, undefined, [true])).toBe(
      resolveHashSeed(Number(true))
    );
  });
});
