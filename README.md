# @avioweave/foundation (working codename)

> **Working codename — not yet confirmed by Lewis.**

Deterministic seeded hash, PRNG, noise, math, coordinate-wrapping and Voronoi primitives for the
[AvioWeave](https://github.com/avioweave) family. Part of the AvioWeave family.

This is a faithful TypeScript port of the relevant modules of
[`@kognabo/foundation`](https://git.lewismoten.com/kognabo/foundation) (v0.1.1, MIT), Kognabo's mature,
statistically-tested shared-utilities package. It exists to give AvioWeave one canonical source of seeded
procedural-generation primitives, replacing ad-hoc, independently-reimplemented `seedFromLocation()`-style
helpers duplicated across `avioweave/trees` (`src/geoseed.js`) and `avioweave/surfaces` (`src/noise.js`) —
two functions with the same name and *different* signatures
(`seedFromLocation(loc, species, salt)` vs. `seedFromLocation(x, z, cell, salt)`) that each reinvent the
same problem without the statistical-quality tests this package carries.

## Why "foundation"

Named directly after its source, `@kognabo/foundation`, to make the lineage obvious and because it plays
the same role here that it plays there: the one place hashing, noise, PRNG, coordinate-wrapping and
Voronoi logic live, that every other AvioWeave terrain/vegetation/scatter repo depends on instead of
rolling its own.

## What was ported

Ported with the real public API read from source first (not guessed from the README), from
`git.lewismoten.com/kognabo/foundation` on the `develop` branch:

- **Hash** — `src/hash/core.ts`, `src/hash/types.ts`: FNV-1a-style stable seed construction
  (`createHashSeed`, `registerHashLabel`/`registerHashLabels`, `resolveHashSeedInput`,
  `appendHashSeedNumber`/`appendHashSeedLabel`/`appendHashSeedPart`) and 2D hashing (`hash2D`,
  `hash2DWithSeed`, `normalizeHash`). Its statistical-quality test, `src/hash/core.quality.test.ts`
  (collision-freedom and bucket-uniformity chi-squared check, avalanche/bit-flip check over a
  256x256 grid across representative seeds), is ported as `src/hash/core.quality.test.ts`.
- **Math** — `src/math/core.ts`: `clamp`, `fract`, `lerp`, `smoothstep`, `degreesToRadians`,
  `wrapRadians`, `cardinalFromAngle`, and the `CardinalDirection` type.
- **Noise** — `src/noise/core.ts`: `valueNoise2D`, `signedValueNoise2D`, `tileableValueNoise2D`,
  `octaveNoise2D`/`fbmNoise2D`, `signedFbmNoise2D`, `turbulenceNoise2D`, `billowNoise2D`,
  `ridgedNoise2D`, `domainWarpNoise2D`, and their `Noise2DOptions`/`DomainWarp2DOptions`/
  `TileableNoise2DOptions` types.
- **Position** — `src/position/core.ts`, `src/position/types.ts`: world-coordinate wrapping
  (`wrapWorldCoordinate`, `snapWorldCoordinate`), longitude wrapping (`wrapLongitude`), and
  world-to-GPS conversion (`toGps`), plus `WorldPositionLike`/`FacingPositionLike`/`GpsLike`. Its
  invariant sweep test, `src/position/core.sweep.test.ts` (finite/bounded/idempotent checks over
  extreme finite values across several world widths), is ported as
  `src/position/core.sweep.test.ts`.
- **PRNG** — `src/prng/core.ts`: `createRandom`, a SplitMix32-style seeded stream (explicitly
  documented upstream as **not cryptographic**). Its statistical-quality test,
  `src/prng/core.quality.test.ts` (collision-freedom, chi-squared bucket uniformity, serial
  correlation, bit-balance over 100k samples across representative seeds), is ported as
  `src/prng/core.quality.test.ts`.
- **Voronoi** — `src/voronoi/core.ts`: `voronoiCells` (bounded, clipped cell polygons with area,
  centroid and neighbor adjacency), `voronoiSiteIndexAt` (nearest-site point query), and
  `relaxVoronoiSites` (Lloyd's-algorithm relaxation), with the full 40+-case property/edge-case
  test suite covering duplicate sites, out-of-bounds sites, degenerate bounds, adjacency symmetry,
  and determinism.
- **Internal quality metrics** — `src/internal/quality-metrics.ts`: the shared chi-squared,
  bit-flip-count, and serial-correlation helpers the hash and PRNG quality tests depend on, ported
  so those tests run standalone here rather than re-deriving the statistics.
- **Constants** — `src/constants.ts`: `CHUNK_SIZE`, `UINT32_GOLDEN_RATIO`, `UINT32_RANGE`.
- A root `src/index.ts` re-exporting the above under one entry point, mirroring
  `@kognabo/foundation`'s own `./core` module shape (this package has no POI/world-naming layer, so
  the root entry point here *is* the equivalent of upstream's `core` entry).

Every ported module's test file — happy-path and statistical-quality/invariant-sweep alike — was
carried over, not just rewritten to "pass": the hash and PRNG quality tests assert the same chi-squared
thresholds, collision-freedom, and bit-balance bounds the source package enforces, and the position
sweep test runs the same extreme-value matrix.

## What was deliberately left out, and why

- **POI naming** (`src/poi/`) and **World naming** (`src/world-naming/`) — Kognabo's deterministic
  point-of-interest and world-feature naming services. Skipped per the task's scope: nothing in
  AvioWeave's terrain/vegetation/boulder work currently needs named-feature generation, and porting
  naming data/services that no AvioWeave repo consumes yet would be speculative. If a future
  AvioWeave repo needs deterministic place-naming, it can be ported then with a real consumer in
  hand.
- **`pickFrom`** (`src/poi/pick-from.ts` / `src/internal/pick-from.ts` in the upstream tree) — a
  tiny POI-naming helper with no caller outside that naming layer. Left out because it has nothing
  to serve without POI naming.
- **The `dev/` lab app, Storybook/`lab-controls` tooling, benchmarks, dependency-cruiser, knip, and
  the full `check:repo` script surface** — upstream's manual-testing playground and repo-hygiene
  tooling. This port keeps a plain `build`/`test`/`test:quality`/`test:coverage`/`typecheck` script
  surface (matching `avioweave/charts`'s existing convention) rather than reproducing Kognabo's
  whole internal tooling stack, which depends on private registry packages
  (`@kognabo/lab-controls`, `@kognabo/charts` via a private Forgejo git dependency) this repo has no
  reason to pull in.
- **Benchmark files** (`*.bench.ts`) — present upstream for every module; not ported, since there's
  no established AvioWeave benchmarking convention yet to fold them into. Worth revisiting once
  there's a real performance budget to guard.

## Determinism contract

Carried over verbatim from upstream, because it is the entire reason this package exists: **for the
same package version and the same finite inputs, seeded hash, noise, PRNG, and coordinate operations
produce the same results.** Treat a seed together with its input values and this package's version as
the reproducibility key — persist those, not generated outputs, when something needs to be
reconstructed later. This package is not cryptographic and makes no compatibility guarantee across a
future breaking (major) release.

## Install

```bash
npm install @avioweave/foundation
```

```ts
import { createRandom, hash2D, valueNoise2D, toGps, voronoiCells } from '@avioweave/foundation';
// or a focused entry point:
import { hash2D } from '@avioweave/foundation/hash';
```

## Scripts

- `npm test` — the full happy-path/property suite.
- `npm run test:quality` — the statistical-quality tests (hash and PRNG), run separately because
  they churn through large sample counts (100k+ draws) and are slower than the rest of the suite —
  mirroring upstream's own `test`/`test:quality` split.
- `npm run build` — bundles ESM + CJS + types via `tsup`.
- `npm run typecheck` — `tsc --noEmit`.

## Links

- Source: [`@kognabo/foundation`](https://git.lewismoten.com/kognabo/foundation) (MIT, v0.1.1)
- Part of the [AvioWeave](https://github.com/avioweave) family.
