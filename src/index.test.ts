import { describe, expect, it } from 'vitest';
import * as root from './index.ts';
import { CHUNK_SIZE } from './constants.ts';
import * as hashModule from './hash/index.ts';
import { hash2D } from './hash/core.ts';
import * as mathModule from './math/index.ts';
import { wrapRadians } from './math/core.ts';
import * as noiseModule from './noise/index.ts';
import { valueNoise2D } from './noise/core.ts';
import * as positionModule from './position/index.ts';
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

  // The root entry point (`import ... from '@avioweave/foundation'`) is documented as
  // re-exporting "the above under one entry point" for every focused subpath module
  // (`@avioweave/foundation/hash`, `/math`, `/position`, etc). A value exported from a
  // subpath module but silently missing from the root means a consumer's choice of import
  // path changes what's available to them, which is exactly the kind of foundational-library
  // inconsistency that's easy to introduce by hand (e.g. `mixHashCharacter`/`mixHashNumber`,
  // `degreesToRadians`, and the `LATITUDE_*`/`LONGITUDE_*` constants were all exported from
  // their own module's `index.ts` but missing from the root before this test existed) and
  // easy to miss in review since both files look complete in isolation. This test walks every
  // named export of every focused module and asserts it also exists on root (allowing the one
  // deliberate, documented rename: `wrapRadians` -> `normalizeAngle`), so a future addition to
  // a focused module that isn't mirrored on root fails loudly instead of silently drifting.
  it.each([
    ['hash', hashModule],
    ['math', mathModule],
    ['noise', noiseModule],
    ['position', positionModule],
  ])('every named export of %s/index.ts also exists on the root entry point', (_name, mod) => {
    for (const key of Object.keys(mod)) {
      if (key === 'wrapRadians') {
        // Deliberately renamed on root; covered by the normalizeAngle assertion above.
        expect(root.normalizeAngle).toBe(wrapRadians);
        continue;
      }
      expect(root, `root is missing '${key}', exported from this module`).toHaveProperty(key);
      expect((root as Record<string, unknown>)[key]).toBe((mod as Record<string, unknown>)[key]);
    }
  });
});
