# Foundation: shared scatter/placement engine (next module)

## Why this belongs here, not a new repo
This repo's own README already claims the role: *"the one place hashing, noise, PRNG,
coordinate-wrapping and Voronoi logic live, that every other AvioWeave terrain/vegetation/scatter
repo depends on instead of rolling its own."* Object *placement* (deciding where things go on a
terrain, at what density, filtered by slope/elevation/exclusion zones) is the same category of
problem as the noise/hash primitives already here — it should ship from `@avioweave/foundation`
as `scatter.ts` (or a `scatter/` submodule if it grows large), not as a new repo.

## What's duplicated today (read these before writing anything)
- `avioweave/boulders/src/index.js` — `planBoulders()`. This is the best-formed version that
  exists: a pure, worker-safe heightfield planner, world-anchored grid, elevation-band + slope
  filtering, central-difference slope estimation, deterministic given the same inputs. **Use this
  as your starting point/reference implementation**, not a blank page.
- `avioweave/trees` and `avioweave/plants` — as of this writing neither has a dedicated
  scatter/placement module (`grep` for `scatter|density|placeTree|placeBed` in their `src/` turned
  up nothing), which means their current placement logic (if any) is likely ad hoc/inline in a
  build or demo file. Find it (search `src/build.js`, `src/demo.js`, or wherever each repo
  generates multiple instances across an area) and confirm whether it should be replaced outright
  or whether it's actually using something reasonable already.
- `avioweave/garden` — has a zone-aware bed/row planner (different problem: deterministic grid
  layout within a fixed plot, not natural-looking random scatter) — NOT a duplicate of this, don't
  try to unify it, but read it for prior art on the "layout within explicit bounds" half of the
  problem if useful.

## What to build
A generic, framework-agnostic (no three.js dependency) scatter engine with:
1. **Candidate generation**: world-anchored grid or Poisson-disc sampling over a bounds rectangle,
   parameterized by `spacing`/`minDistance`.
2. **Filtering**: inclusive elevation band, slope range (rise/run, central-difference estimate —
   port boulders' exact math), and an optional exclusion-zone list (polygons/circles to keep clear
   — buildings, roads, water) since several consumers will need "don't place a boulder/tree through
   a building" and nothing upstream currently does that.
3. **Density/jitter controls**: per-cell probability, position jitter within a cell, rotation/scale
   randomization driven by this repo's existing seeded PRNG (don't add a second RNG).
4. **Deterministic output**: same inputs + same seed = same placements, matching this repo's
   existing contract for every other primitive.
5. Output format: plain `{x, y, z, rotationY, scale, seed}[]` — no mesh/three.js objects. Consumers
   (boulders, trees, plants, garden) own turning candidates into geometry.

## Repos to rework once this ships
- **`avioweave/boulders`** — replace `planBoulders()` with a thin wrapper around the new
  `@avioweave/foundation` scatter module (or deprecate it in favor of direct foundation use);
  this is the reference implementation being promoted upstream, so boulders becomes the first real
  consumer, not an afterthought.
- **`avioweave/trees`**, **`avioweave/plants`** — audit their current per-instance placement code
  (wherever it actually lives) and migrate to the shared engine, especially the elevation-band
  logic described in the `boulders` README's "boundary with surfaces" section.
- **`avioweave/garden`** — not a forced migration (different problem shape), but check whether its
  row/bed logic could opt into the new exclusion-zone support if useful (e.g. not placing a crop row
  through a shed).
- **`avioweave/carnival`**, **`avioweave/parks`** — anywhere a "scatter some props across a midway
  footprint/campground" need shows up in the future should use this instead of writing one more
  bespoke placement loop.

## Done means
- Real `npm test` unit coverage proving determinism (same seed → same output), slope/elevation
  filtering correctness, and exclusion-zone rejection.
- `boulders` actually migrated and re-verified live (not just the library shipped and unused).
- Updated `README.md` here documenting the new export with a usage snippet.
- Push to `main`, no PR (standing org convention). Commit as Lewis Moten with a
  `Co-authored-by: Claude Sonnet 5 <noreply@anthropic.com>` trailer.
