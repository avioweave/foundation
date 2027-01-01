# Audit (2027-01-01)

Scope: foundation's own correctness/typing/test coverage as the shared dependency other
AvioWeave repos build on, plus whether consumer repos' real usage matches what foundation
actually exports. See commit history for what changed as part of this pass.

## Fixed in this pass (foundation repo)

- **Root entry point was missing exports present on focused subpath modules.**
  `mixHashCharacter`/`mixHashNumber` (hash), `degreesToRadians` (math), and
  `LATITUDE_MAX`/`LATITUDE_MIN`/`LONGITUDE_MAX`/`LONGITUDE_MIN`/`LONGITUDE_RANGE` (position)
  were exported from their own module's `index.ts` but silently absent from root
  `src/index.ts`, even though the README says root "re-export[s] the above under one entry
  point." A consumer choosing `import ... from '@avioweave/foundation'` got a smaller surface
  than the same consumer importing `from '@avioweave/foundation/hash'`. Fixed by adding the
  missing re-exports, and added a parity test (`src/index.test.ts`) that walks every named
  export of hash/math/noise/position's `index.ts` and asserts each also exists (and is
  reference-identical) on root, so a future addition to a focused module that isn't mirrored on
  root fails a test instead of drifting silently again. No consumer repo currently imports these
  four names (checked trees/plants/surfaces/boulders), so this is a latent-bug fix, not a
  behavior change for anything live today. Verified: 154/154 tests pass (up from 150), `tsc
  --noEmit` clean, `npm run build` emits the new names in the real `dist/*.d.ts`, all re-verified
  on a throwaway fresh clone after pushing.

- **`avioweave/trees` was pinned to a stale, diverged foundation branch.**
  `trees/package.json` depended on `github:avioweave/foundation#fix/npm-install-prepare-build`,
  a branch forked from foundation's history *before* the scatter/placement engine and
  `publishConfig.access=public` landed on `main`, and never rebased/merged since — it had
  actually regressed relative to `main` (missing the `./scatter` export, missing
  `publishConfig`). Repointed to `#main`, regenerated `trees/package-lock.json`, deleted the now-
  unreferenced stale branch on GitHub (confirmed no other repo's `package.json`/lockfile pointed
  at it first). Verified: fresh clone of trees, `npm install` (foundation's `prepare` script
  builds `dist/` correctly via the git dependency), `npm test` — 58/58 real tests pass (the
  other 9 in that suite are pre-existing skips gated on an `AVIOWEAVE_SIM` env var this machine
  doesn't have, unrelated to this change, confirmed present before and after).

## What's genuinely solid (checked, not assumed)

- 150 pre-existing tests (154 after this pass) across 18 files, including the ported
  statistical-quality suites (hash/PRNG chi-squared + avalanche, position invariant sweep,
  40+-case Voronoi property tests) — all pass on a fresh clone.
- `tsc --noEmit` clean under `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- `npm run build` (tsup) emits real `.d.ts`/`.d.cts` per entry point (root + 7 focused subpaths:
  hash, math, noise, position, prng, scatter, voronoi) — genuinely typed, not hand-maintained
  stubs.
- v8 coverage: 99.3% statements / 98.7% branches / 100% functions / 100% lines (the only
  uncovered lines are 3 branch edges in `scatter/core.ts`).
- `boulders` already consumes `@avioweave/foundation/scatter`'s `planScatter` correctly, pinned
  to a real `main` commit (`9bd1a7f`, after the scatter engine existed) — 15/15 tests pass.

## Needs Lewis's decision (not fixed here — behavior-sensitive)

1. **`avioweave/surfaces` still has its own duplicate `hash32`/`seedFromLocation`/`mulberry32`
   in `src/noise.js`**, unmigrated to foundation, even though foundation's own README names
   `surfaces`'s `noise.js` specifically as one of the two duplicated implementations it was
   created to replace. `surfaces` doesn't depend on `@avioweave/foundation` at all yet. Not
   swapped in here because `mulberry32` (surfaces) and foundation's `createRandom`
   (SplitMix32-style) are different PRNG algorithms — migrating would silently change every
   already-baked texture/placement surfaces has ever generated with the old RNG. This needs an
   explicit decision: migrate with an accepted one-time visual diff, keep surfaces's `noise.js`
   as a permanently-separate implementation (and say so in foundation's README, since right now
   it's listed as "replaced" when it isn't), or add a parallel/opt-in path.

2. **`avioweave/plants` has its own duplicate `seedFromLocation`/`hash32`/`strHash` in
   `src/geoseed.js`**, deliberately written to byte-match `trees`'s own pre-foundation
   `geoseed.js` (its own comment says so), and does not depend on `@avioweave/foundation` at
   all. `trees` has since migrated string-hashing (not coordinate-hashing) to foundation's
   `registerHashLabel`; `plants` has not followed. Not touched here for the same reason
   `trees`'s own coordinate hash (`hash32` from `generator.js`) was deliberately *not* unified
   with foundation: unifying the string-hash piece only is safe (verified byte-identical), but
   it's plants's own call whether to take that same partial migration trees took, given it's a
   second codebase to change and verify byte-identity in.

3. **`trees`'s own coordinate hash (`./src/generator.js`'s `hash32`) stays independent of
   foundation's hash chain by design** (documented in `trees/src/geoseed.js` itself: sim-parity
   and a tested `makePatch`/`seedFromLocation` agreement invariant both pin it there). This is
   already a deliberate, documented decision from the original port — flagging it here only so
   it isn't mistaken for an unmigrated gap on a future audit pass.

4. **POI naming and world-feature naming** (`@kognabo/foundation`'s `src/poi/`,
   `src/world-naming/`) remain unported, per the original port's own stated scope (no current
   AvioWeave consumer needs deterministic place-naming). Unchanged call, just restating it's
   still an open door if a future repo needs it.
