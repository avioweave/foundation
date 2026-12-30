import { clamp } from '../math/core.ts';

/** A point in the plane. Both a diagram's input and its polygon vertices. */
export type VoronoiPoint = {
  x: number;
  y: number;
};

/**
 * The rectangle the diagram is drawn inside.
 *
 * A Voronoi diagram over a finite set of sites has unbounded cells around the
 * hull, so every practical use of one clips it to a window. Making the window
 * an argument rather than deriving it from the sites keeps the result stable
 * when a caller adds a site: the cells change, the frame does not.
 */
export type VoronoiBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** One site's region, already clipped to the diagram's bounds. */
export type VoronoiCell = {
  /** Index of this cell's site in the input array. */
  index: number;
  /** The input site, copied so callers cannot reach back through it. */
  site: VoronoiPoint;
  /**
   * The region's corners in counter-clockwise order, or empty when the site
   * owns no area (see {@link voronoiCells} on duplicates and outside sites).
   */
  polygon: VoronoiPoint[];
  /** Indices of the sites across this cell's edges, ascending. */
  neighbors: number[];
  /** Area of {@link polygon}. Zero when the polygon is empty. */
  area: number;
  /** Area centroid, or the site itself when the polygon is empty. */
  centroid: VoronoiPoint;
};

/**
 * Points closer together than this are the same point.
 *
 * Two sites at the same spot have no perpendicular bisector to separate them,
 * so the diagram is undefined between them and one has to yield. The threshold
 * is absolute rather than relative because the alternative - scaling it by the
 * coordinates - would make a diagram's shape depend on where in the plane it
 * was drawn, and these diagrams are used as world regions at arbitrary offsets.
 */
const SAME_POINT = 1e-9;

/**
 * How far outside a half-plane a vertex may sit and still count as on it.
 *
 * Clipping walks the same corner through many bisectors, and a corner that is
 * exactly on one is reported by the next as a hair inside or a hair outside
 * depending on rounding. Treating that hair as "on the line" keeps a shared
 * corner from splintering into a sliver.
 */
const ON_EDGE = 1e-9;

function boundsPolygon(bounds: VoronoiBounds): VoronoiPoint[] {
  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ];
}

/**
 * Signed area doubled, positive for counter-clockwise winding.
 *
 * The doubling is deliberate: every caller either halves it once at the end or
 * only wants the sign, and dividing twice is how a centroid drifts.
 */
function doubleSignedArea(polygon: VoronoiPoint[]): number {
  let total = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]!;
    const next = polygon[(index + 1) % polygon.length]!;
    total += current.x * next.y - next.x * current.y;
  }
  return total;
}

/**
 * Clip `polygon` to the half-plane of points at least as close to `keep` as to
 * `against`.
 *
 * This is one Sutherland-Hodgman pass against the perpendicular bisector. The
 * bisector is written as `dot(normal, p) <= offset`, with `normal` pointing
 * from `keep` toward `against`, so "inside" is the side `keep` is on.
 */
function clipToBisector(
  polygon: VoronoiPoint[],
  keep: VoronoiPoint,
  against: VoronoiPoint
): VoronoiPoint[] {
  const normalX = against.x - keep.x;
  const normalY = against.y - keep.y;
  const offset =
    (normalX * (keep.x + against.x) + normalY * (keep.y + against.y)) / 2;

  const clipped: VoronoiPoint[] = [];

  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]!;
    const next = polygon[(index + 1) % polygon.length]!;
    const currentGap = offset - (normalX * current.x + normalY * current.y);
    const nextGap = offset - (normalX * next.x + normalY * next.y);
    const currentInside = currentGap >= -ON_EDGE;
    const nextInside = nextGap >= -ON_EDGE;

    // A line crossing a convex ring always leaves a corner on each side, so a
    // clip that keeps nothing also crosses nothing and `clipped` comes back
    // empty on its own - no separate wipe-out case to carry.
    if (currentInside) clipped.push(current);

    if (currentInside !== nextInside) {
      // The two gaps sit on opposite sides of the same threshold, so they
      // cannot be equal and the division has no zero to guard against.
      const along = currentGap / (currentGap - nextGap);
      clipped.push({
        x: current.x + (next.x - current.x) * along,
        y: current.y + (next.y - current.y) * along,
      });
    }
  }

  return clipped;
}

/**
 * Drop corners that repeat the one before them, ring included.
 *
 * Where four sites meet at one point, two bisectors cross the ring at the very
 * same corner and each contributes it, leaving a zero-length edge. Left in, it
 * is a corner a renderer draws twice and - worse - an edge whose midpoint is
 * that meeting point, equidistant from all four sites, which {@link neighborsOf}
 * would read as adjacency between two cells that only touch at a point.
 */
function dropRepeatedCorners(polygon: VoronoiPoint[]): VoronoiPoint[] {
  const kept: VoronoiPoint[] = [];

  for (const point of polygon) {
    const previous = kept[kept.length - 1];
    if (
      previous !== undefined &&
      Math.abs(previous.x - point.x) <= SAME_POINT &&
      Math.abs(previous.y - point.y) <= SAME_POINT
    ) {
      continue;
    }
    kept.push(point);
  }

  const first = kept[0];
  const last = kept[kept.length - 1];
  if (
    kept.length > 1 &&
    first !== undefined &&
    last !== undefined &&
    Math.abs(first.x - last.x) <= SAME_POINT &&
    Math.abs(first.y - last.y) <= SAME_POINT
  ) {
    kept.pop();
  }

  return kept;
}

/** Area and area-weighted centroid of a non-empty polygon. */
function centroidOf(polygon: VoronoiPoint[]): {
  area: number;
  centroid: VoronoiPoint;
} {
  const doubled = doubleSignedArea(polygon);
  const area = Math.abs(doubled) / 2;

  // A polygon with corners but no area - a sliver, or a cell pinched flat
  // between two sites - divides by zero in the area-weighted formula. The
  // corner average is the honest answer for a shape with no interior.
  if (area === 0) {
    let sumX = 0;
    let sumY = 0;
    for (const point of polygon) {
      sumX += point.x;
      sumY += point.y;
    }
    return {
      area: 0,
      centroid: { x: sumX / polygon.length, y: sumY / polygon.length },
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]!;
    const next = polygon[(index + 1) % polygon.length]!;
    const cross = current.x * next.y - next.x * current.y;
    sumX += (current.x + next.x) * cross;
    sumY += (current.y + next.y) * cross;
  }

  return {
    area,
    centroid: { x: sumX / (3 * doubled), y: sumY / (3 * doubled) },
  };
}

/**
 * How far two distances may differ and still count as equal when deciding
 * whether a site sits across a cell edge.
 *
 * The comparison is against distances rather than squared distances so the
 * tolerance means the same thing near the origin and far from it, and it is
 * scaled by the distance itself because that is where the rounding comes from.
 */
const SAME_DISTANCE = 1e-7;

/**
 * Indices of the sites across `polygon`'s edges, ascending.
 *
 * Read off the finished polygon rather than accumulated while clipping: a
 * bisector can take a bite out of the frame and then have its whole edge cut
 * away again by a later site, and a cell is only adjacent to the regions it
 * still touches. Every interior edge is equidistant from its own site and one
 * other by construction, so the midpoint test is exact; edges lying on the
 * bounds have no such site and drop out on their own.
 */
function neighborsOf(
  polygon: VoronoiPoint[],
  sites: readonly VoronoiPoint[],
  index: number
): number[] {
  const site = sites[index]!;
  const found = new Set<number>();

  for (let corner = 0; corner < polygon.length; corner += 1) {
    const current = polygon[corner]!;
    const next = polygon[(corner + 1) % polygon.length]!;
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    const own = Math.hypot(site.x - midX, site.y - midY);
    const tolerance = SAME_DISTANCE * Math.max(1, own);

    let best = -1;
    let bestDistance = Infinity;
    for (let other = 0; other < sites.length; other += 1) {
      if (other === index) continue;
      // A site that yielded its region to an earlier copy of itself borders
      // nothing, and it sits close enough to that copy to pass the
      // equidistance test against every edge the copy owns.
      if (isDuplicateOfEarlier(sites, other)) continue;
      const candidate = sites[other]!;
      const distance = Math.hypot(candidate.x - midX, candidate.y - midY);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = other;
      }
    }

    if (best !== -1 && Math.abs(bestDistance - own) <= tolerance) {
      found.add(best);
    }
  }

  return [...found].sort((a, b) => a - b);
}

function isDuplicateOfEarlier(
  sites: readonly VoronoiPoint[],
  index: number
): boolean {
  const site = sites[index]!;
  for (let earlier = 0; earlier < index; earlier += 1) {
    const other = sites[earlier]!;
    if (
      Math.abs(other.x - site.x) <= SAME_POINT &&
      Math.abs(other.y - site.y) <= SAME_POINT
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Build the Voronoi diagram of `sites`, clipped to `bounds`.
 *
 * Each cell is the set of points in `bounds` closer to its own site than to any
 * other, so the cells tile the rectangle exactly and share their edges. That is
 * what makes the result usable as a region map: every point on the map belongs
 * to exactly one region, and `neighbors` is the region adjacency graph.
 *
 * The result depends only on the numbers passed in - no clock, no randomness,
 * no iteration over object keys - so the same sites and bounds always give the
 * same diagram, on any platform.
 *
 * Two situations produce a cell with an empty polygon, and both are reported
 * rather than thrown:
 *
 * - **Duplicate sites.** Two sites at the same point have no bisector between
 *   them. The earlier one in the array keeps the region; every later copy gets
 *   an empty cell. Ties break by input order so a caller can rely on it.
 * - **Sites outside the bounds.** A site off the window can still own part of
 *   it, and then it gets a real polygon. If it does not, its cell is empty.
 *
 * An empty `sites` array gives an empty result; the bounds are not returned as
 * a cell of their own.
 *
 * Cost is O(n^2) in the number of sites - every site is clipped against every
 * other - which is the right trade for the region counts a map uses (tens to a
 * few thousand) and keeps the whole diagram exact and branch-free at the edges.
 *
 * @param sites - Region seeds. Not mutated; points are copied into the result.
 * @param bounds - The window to clip to. Empty or inverted bounds (`maxX` at or
 *   below `minX`, or the same in y) give every site an empty cell.
 */
export function voronoiCells(
  sites: readonly VoronoiPoint[],
  bounds: VoronoiBounds
): VoronoiCell[] {
  const degenerate = bounds.maxX <= bounds.minX || bounds.maxY <= bounds.minY;
  const frame = boundsPolygon(bounds);

  return sites.map((site, index) => {
    const empty: VoronoiCell = {
      index,
      site: { x: site.x, y: site.y },
      polygon: [],
      neighbors: [],
      area: 0,
      centroid: { x: site.x, y: site.y },
    };

    if (degenerate || isDuplicateOfEarlier(sites, index)) return empty;

    let polygon = frame;

    for (let other = 0; other < sites.length; other += 1) {
      if (other === index) continue;
      const against = sites[other]!;
      if (
        Math.abs(against.x - site.x) <= SAME_POINT &&
        Math.abs(against.y - site.y) <= SAME_POINT
      ) {
        // A later duplicate of this site. It has already yielded its region;
        // clipping against it here would take half of ours with it.
        continue;
      }

      polygon = clipToBisector(polygon, site, against);
      if (polygon.length === 0) break;
    }

    polygon = dropRepeatedCorners(polygon);
    if (polygon.length === 0) return empty;

    const { area, centroid } = centroidOf(polygon);

    return {
      index,
      site: { x: site.x, y: site.y },
      polygon,
      neighbors: neighborsOf(polygon, sites, index),
      area,
      centroid,
    };
  });
}

/**
 * Index of the site whose region contains `(x, y)`, or `-1` when `sites` is
 * empty.
 *
 * This is the same question {@link voronoiCells} answers with polygons, asked
 * one point at a time and without building them. Ties - a point exactly on an
 * edge - go to the lower index, matching how duplicate sites break.
 *
 * @param sites - Region seeds.
 * @param x - Query x.
 * @param y - Query y.
 */
export function voronoiSiteIndexAt(
  sites: readonly VoronoiPoint[],
  x: number,
  y: number
): number {
  let best = -1;
  let bestDistance = Infinity;

  for (let index = 0; index < sites.length; index += 1) {
    if (isDuplicateOfEarlier(sites, index)) continue;

    const site = sites[index]!;
    const dx = site.x - x;
    const dy = site.y - y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }

  return best;
}

/**
 * Pull a point back inside `bounds`.
 *
 * A centroid of a region already inside the window is inside the window, so
 * this only ever has anything to do on a needle: a cell a fraction of a
 * nanometre wide has an area-weighted centroid that can round a hair past the
 * edge its corners sit on. Left alone, that site is outside the window on the
 * next pass, which is exactly the state relaxation exists to leave behind.
 */
function clampToBounds(
  point: VoronoiPoint,
  bounds: VoronoiBounds
): VoronoiPoint {
  return {
    x: clamp(point.x, bounds.minX, bounds.maxX),
    y: clamp(point.y, bounds.minY, bounds.maxY),
  };
}

/**
 * Move every site to its cell's centroid, `iterations` times.
 *
 * This is Lloyd's algorithm. Sites scattered by a hash cluster and leave slivers
 * next to slabs; a pass or two of relaxation evens the regions out without
 * making them a grid, which is usually what a region map wants. Three passes is
 * already close to the fixed point for most inputs.
 *
 * Sites are clamped back into `bounds` so a site outside the window is drawn
 * into it rather than left behind with an empty cell forever. A site whose cell
 * comes out empty stays where it is.
 *
 * Deterministic and pure: `sites` is not mutated, and a fresh array is
 * returned even when `iterations` is zero or negative.
 *
 * @param sites - Region seeds to relax.
 * @param bounds - The window the diagram is clipped to.
 * @param iterations - How many relaxation passes to run. Values below one
 *   return a copy of the input.
 */
export function relaxVoronoiSites(
  sites: readonly VoronoiPoint[],
  bounds: VoronoiBounds,
  iterations = 1
): VoronoiPoint[] {
  let current: VoronoiPoint[] = sites.map((site) => ({
    x: site.x,
    y: site.y,
  }));

  for (let pass = 0; pass < iterations; pass += 1) {
    current = voronoiCells(current, bounds).map((cell) =>
      cell.polygon.length === 0
        ? cell.site
        : clampToBounds(cell.centroid, bounds)
    );
  }

  return current;
}
