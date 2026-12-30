import { describe, expect, it } from 'vitest';
import {
  billowNoise2D,
  domainWarpNoise2D,
  fbmNoise2D,
  octaveNoise2D,
  ridgedNoise2D,
  signedFbmNoise2D,
  signedValueNoise2D,
  tileableValueNoise2D,
  turbulenceNoise2D,
  valueNoise2D,
} from './core.ts';

describe('noise/core', () => {
  it('keeps deterministic value noise in range', () => {
    const seedHash = 0;
    const value = valueNoise2D(seedHash, 1.25, -3.5);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(1);
    expect(value).toEqual(valueNoise2D(seedHash, 1.25, -3.5));
  });

  it('keeps signed value noise in range', () => {
    const value = signedValueNoise2D(0, 1.25, -3.5);
    expect(value).toBeGreaterThanOrEqual(-1);
    expect(value).toBeLessThanOrEqual(1);
  });

  it('tiles value noise across the configured bounds', () => {
    const options = { width: 8, height: 6 };
    const base = tileableValueNoise2D(0, 2.25, 1.5, options);
    expect(tileableValueNoise2D(0, 10.25, 1.5, options)).toBe(base);
    expect(tileableValueNoise2D(0, 2.25, 7.5, options)).toBe(base);
  });

  it('normalizes invalid or fractional tile sizes before wrapping', () => {
    const base = tileableValueNoise2D(0, 2.25, 1.5, { width: 1, height: 1 });

    expect(
      tileableValueNoise2D(0, 2.25, 1.5, {
        width: 0,
        height: -8,
      })
    ).toBe(base);
    expect(
      tileableValueNoise2D(0, 2.25, 1.5, {
        width: 1.9,
        height: Number.NaN,
      })
    ).toBe(base);
  });

  it('uses default octave options when none are provided', () => {
    const value = octaveNoise2D(0, 1.25, -3.5);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(1);
  });

  it('keeps octave noise values in range', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    expect(octave).toBeGreaterThanOrEqual(0);
    expect(octave).toBeLessThanOrEqual(1);
  });

  it('normalizes invalid octave counts to a single usable octave', () => {
    const singleOctave = octaveNoise2D(0, 1.25, -3.5, { octaves: 1 });
    const defaultOctaves = octaveNoise2D(0, 1.25, -3.5);

    expect(octaveNoise2D(0, 1.25, -3.5, { octaves: 0 })).toBe(singleOctave);
    expect(octaveNoise2D(0, 1.25, -3.5, { octaves: -4 })).toBe(singleOctave);
    expect(octaveNoise2D(0, 1.25, -3.5, { octaves: Number.NaN })).toBe(
      defaultOctaves
    );
    expect(octaveNoise2D(0, 1.25, -3.5, { octaves: 1.9 })).toBe(singleOctave);
  });

  it('aliases octave noise as fbm noise', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    expect(fbmNoise2D(seedHash, x, y, options)).toBe(
      octaveNoise2D(seedHash, x, y, options)
    );
  });

  it('keeps signed fbm noise in range', () => {
    const value = signedFbmNoise2D(0, 1.25, -3.5, getOptions());
    expect(value).toBeGreaterThanOrEqual(-1);
    expect(value).toBeLessThanOrEqual(1);
  });

  it('keeps octave noise deterministic', () => {
    const seedHash = 0;
    const options = getOptions();
    const copy = { ...options };
    const x = 1.25;
    const y = -3.5;
    const octave = octaveNoise2D(seedHash, x, y, options);
    expect(octave).toBe(octaveNoise2D(seedHash, x, y, copy));
  });

  it('changes octave noise with the seed', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    expect(octave).not.toBe(octaveNoise2D(seedHash + 1, x, y, options));
  });

  it('changes octave noise with x', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    expect(octave).not.toBe(octaveNoise2D(seedHash, x + 1, y, options));
  });

  it('changes octave noise with y', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    expect(octave).not.toBe(octaveNoise2D(seedHash, x, y + 1, options));
  });

  it('changes octave noise with octaves', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    options.octaves += 1;
    expect(octave).not.toBe(octaveNoise2D(seedHash, x, y, options));
  });

  it('changes octave noise with persistence', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    options.persistence += 0.1;
    expect(octave).not.toBe(octaveNoise2D(seedHash, x, y, options));
  });

  it('changes octave noise with lacunarity', () => {
    const seedHash = 0;
    const x = 1.25;
    const y = -3.5;
    const options = getOptions();
    const octave = octaveNoise2D(seedHash, x, y, options);
    options.lacunarity += 0.5;
    expect(octave).not.toBe(octaveNoise2D(seedHash, x, y, options));
  });

  it('accepts partial option overrides', () => {
    const base = octaveNoise2D(0, 1.25, -3.5, { octaves: 3 });
    const changed = octaveNoise2D(0, 1.25, -3.5, {
      octaves: 3,
      persistence: 0.9,
    });
    expect(base).not.toBe(changed);
  });

  it('keeps turbulence noise in range', () => {
    const turbulence = turbulenceNoise2D(0, 1.25, -3.5, getOptions());
    expect(turbulence).toBeGreaterThanOrEqual(0);
    expect(turbulence).toBeLessThanOrEqual(1);
  });

  it('keeps billow noise in range', () => {
    const billow = billowNoise2D(0, 1.25, -3.5, getOptions());
    expect(billow).toBeGreaterThanOrEqual(-1);
    expect(billow).toBeLessThanOrEqual(1);
  });

  it('keeps ridged noise in range', () => {
    const ridged = ridgedNoise2D(0, 1.25, -3.5, getOptions());
    expect(ridged).toBeGreaterThanOrEqual(0);
    expect(ridged).toBeLessThanOrEqual(1);
  });

  it('keeps domain-warp noise in range', () => {
    const warped = domainWarpNoise2D(0, 1.25, -3.5, {
      ...getOptions(),
      warpAmplitude: 0.75,
      warpFrequency: 1.5,
    });
    expect(warped).toBeGreaterThanOrEqual(0);
    expect(warped).toBeLessThanOrEqual(1);
  });

  it('normalizes non-finite domain-warp settings to defaults', () => {
    const base = domainWarpNoise2D(0, 1.25, -3.5, getOptions());

    for (const value of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]) {
      expect(
        domainWarpNoise2D(0, 1.25, -3.5, {
          ...getOptions(),
          warpAmplitude: value,
        })
      ).toBe(base);
      expect(
        domainWarpNoise2D(0, 1.25, -3.5, {
          ...getOptions(),
          warpFrequency: value,
        })
      ).toBe(base);
    }
  });
  it('changes domain-warp noise when warp settings change', () => {
    const base = domainWarpNoise2D(0, 1.25, -3.5, {
      ...getOptions(),
      warpAmplitude: 0.25,
      warpFrequency: 1,
    });
    const changed = domainWarpNoise2D(0, 1.25, -3.5, {
      ...getOptions(),
      warpAmplitude: 0.75,
      warpFrequency: 2,
    });
    expect(changed).not.toBe(base);
  });
});

function getOptions() {
  return {
    octaves: 3,
    persistence: 0.6,
    lacunarity: 2.1,
  };
}
