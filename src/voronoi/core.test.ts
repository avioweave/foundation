import { describe, expect, it } from 'vitest';
import {
  relaxVoronoiSites,
  voronoiCells,
  voronoiSiteIndexAt,
  type VoronoiBounds,
  type VoronoiPoint,
} from './core.ts';

const UNIT: VoronoiBounds = { minX: 0, minY: 0, maxX: 1, maxY: 1 };
const SQUARE: VoronoiBounds = { minX: 0, minY: 0, maxX: 10, maxY: 10 };

/**
 * A deterministic scatter that does not lean on anything else in the package.
 * A multiplicative hash of the index, so a failing case is reproducible from
 * its seed alone and nothing here can drift when the PRNG module changes.
 */
function scatter(count: number, seed: number, bounds = SQUARE): VoronoiPoint[] {
  const sites: VoronoiPoint[] = [];
  let state = (seed * 2654435761) >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let index = 0; index < count; index += 1) {
    sites.push({
      x: bounds.minX + next() * (bounds.maxX - bounds.minX),
      y: bounds.minY + next() * (bounds.maxY - bounds.minY),
    });
  }
  return sites;
}

/** The same scatter, spilled wide enough that some sites fall outside SQUARE. */
function spillScatter(count: number, seed: number): VoronoiPoint[] {
  return scatter(count, seed, { minX: -4, minY: -4, maxX: 14, maxY: 14 });
}

function polygonArea(polygon: VoronoiPoint[]): number {
  let total = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]!;
    const next = polygon[(index + 1) % polygon.length]!;
    total += current.x * next.y - next.x * current.y;
  }
  return Math.abs(total) / 2;
}

function boundsArea(bounds: VoronoiBounds): number {
  return (bounds.maxX - bounds.minX) * (bounds.maxY - bounds.minY);
}

describe('voronoi/voronoiCells', () => {
  it('gives a single site the whole window', () => {
    const [cell] = voronoiCells([{ x: 0.25, y: 0.75 }], UNIT);

    expect(cell?.polygon).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ]);
    expect(cell?.area).toBe(1);
    expect(cell?.neighbors).toEqual([]);
    expect(cell?.centroid.x).toBeCloseTo(0.5, 12);
    expect(cell?.centroid.y).toBeCloseTo(0.5, 12);
  });

  it('splits the window on the perpendicular bisector of two sites', () => {
    const cells = voronoiCells(
      [
        { x: 2, y: 5 },
        { x: 8, y: 5 },
      ],
      SQUARE
    );

    expect(cells[0]?.area).toBeCloseTo(50, 9);
    expect(cells[1]?.area).toBeCloseTo(50, 9);
    for (const point of cells[0]?.polygon ?? []) {
      expect(point.x).toBeLessThanOrEqual(5 + 1e-9);
    }
    for (const point of cells[1]?.polygon ?? []) {
      expect(point.x).toBeGreaterThanOrEqual(5 - 1e-9);
    }
    expect(cells[0]?.neighbors).toEqual([1]);
    expect(cells[1]?.neighbors).toEqual([0]);
  });

  it('winds every polygon counter-clockwise', () => {
    for (const cell of voronoiCells(scatter(40, 7), SQUARE)) {
      let signed = 0;
      const polygon = cell.polygon;
      for (let index = 0; index < polygon.length; index += 1) {
        const current = polygon[index]!;
        const next = polygon[(index + 1) % polygon.length]!;
        signed += current.x * next.y - next.x * current.y;
      }
      expect(signed).toBeGreaterThan(0);
    }
  });

  it('tiles the window: the cell areas sum to the bounds area', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const total = voronoiCells(scatter(30, seed), SQUARE).reduce(
        (sum, cell) => sum + cell.area,
        0
      );
      expect(total).toBeCloseTo(boundsArea(SQUARE), 6);
    }
  });

  it('reports an area that matches its own polygon', () => {
    for (const cell of voronoiCells(scatter(25, 11), SQUARE)) {
      expect(cell.area).toBeCloseTo(polygonArea(cell.polygon), 9);
    }
  });

  it('puts every polygon corner inside the bounds', () => {
    for (const cell of voronoiCells(scatter(30, 13), SQUARE)) {
      for (const point of cell.polygon) {
        expect(point.x).toBeGreaterThanOrEqual(SQUARE.minX - 1e-9);
        expect(point.x).toBeLessThanOrEqual(SQUARE.maxX + 1e-9);
        expect(point.y).toBeGreaterThanOrEqual(SQUARE.minY - 1e-9);
        expect(point.y).toBeLessThanOrEqual(SQUARE.maxY + 1e-9);
      }
    }
  });

  it('agrees with a brute-force nearest-site sweep over the window', () => {
    const sites = scatter(12, 17);
    const cells = voronoiCells(sites, SQUARE);
    const owner = new Map<number, number>();
    cells.forEach((cell, index) => {
      if (cell.polygon.length > 0) owner.set(index, index);
    });

    let checked = 0;
    for (let stepX = 0; stepX < 40; stepX += 1) {
      for (let stepY = 0; stepY < 40; stepY += 1) {
        const x = ((stepX + 0.5) / 40) * 10;
        const y = ((stepY + 0.5) / 40) * 10;
        const expected = voronoiSiteIndexAt(sites, x, y);
        const containing = cells.filter((cell) =>
          pointInPolygon(cell.polygon, x, y)
        );
        expect(containing).toHaveLength(1);
        expect(containing[0]?.index).toBe(expected);
        checked += 1;
      }
    }
    expect(checked).toBe(1600);
  });

  it('makes adjacency symmetric', () => {
    const cells = voronoiCells(scatter(35, 19), SQUARE);
    for (const cell of cells) {
      for (const other of cell.neighbors) {
        expect(cells[other]?.neighbors).toContain(cell.index);
      }
    }
  });

  it('never lists a site as its own neighbour or repeats one', () => {
    for (const cell of voronoiCells(scatter(35, 23), SQUARE)) {
      expect(cell.neighbors).not.toContain(cell.index);
      expect(new Set(cell.neighbors).size).toBe(cell.neighbors.length);
      expect([...cell.neighbors].sort((a, b) => a - b)).toEqual(cell.neighbors);
    }
  });

  it('never names a neighbour that has no region of its own', () => {
    for (const seed of [3, 5, 7, 11, 13]) {
      const cells = voronoiCells(spillScatter(14, seed), SQUARE);
      const homeless = new Set(
        cells.filter((cell) => cell.polygon.length === 0).map((c) => c.index)
      );
      expect(homeless.size).toBeGreaterThan(0);
      for (const cell of cells) {
        for (const other of cell.neighbors) {
          expect(homeless.has(other)).toBe(false);
        }
      }
    }
  });

  it('keeps adjacency symmetric when sites spill outside the window', () => {
    for (const seed of [3, 5, 7, 11, 13]) {
      const cells = voronoiCells(spillScatter(14, seed), SQUARE);
      for (const cell of cells) {
        for (const other of cell.neighbors) {
          expect(cells[other]?.neighbors).toContain(cell.index);
        }
      }
    }
  });

  it('leaves out a site whose bisector cut the frame but shares no edge', () => {
    const cells = voronoiCells(
      [
        { x: 1, y: 5 },
        { x: 5, y: 5 },
        { x: 9, y: 5 },
      ],
      SQUARE
    );

    expect(cells[0]?.neighbors).toEqual([1]);
    expect(cells[1]?.neighbors).toEqual([0, 2]);
    expect(cells[2]?.neighbors).toEqual([1]);
  });

  it('copies the site instead of handing back the caller\u2019s object', () => {
    const sites = [{ x: 3, y: 4 }];
    const [cell] = voronoiCells(sites, SQUARE);

    expect(cell?.site).toEqual({ x: 3, y: 4 });
    expect(cell?.site).not.toBe(sites[0]);

    (sites[0] as VoronoiPoint).x = 99;
    expect(cell?.site.x).toBe(3);
  });

  it('is deterministic across repeated calls', () => {
    const sites = scatter(50, 29);
    expect(voronoiCells(sites, SQUARE)).toEqual(voronoiCells(sites, SQUARE));
  });

  it('does not mutate the sites it was given', () => {
    const sites = scatter(10, 31);
    const before = structuredClone(sites);
    voronoiCells(sites, SQUARE);
    expect(sites).toEqual(before);
  });

  it('returns nothing for an empty site list', () => {
    expect(voronoiCells([], SQUARE)).toEqual([]);
  });

  it('gives the earlier of two duplicate sites the region', () => {
    const cells = voronoiCells(
      [
        { x: 4, y: 4 },
        { x: 4, y: 4 },
      ],
      SQUARE
    );

    expect(cells[0]?.area).toBe(100);
    expect(cells[0]?.polygon).toHaveLength(4);
    expect(cells[1]?.polygon).toEqual([]);
    expect(cells[1]?.area).toBe(0);
    expect(cells[1]?.neighbors).toEqual([]);
    expect(cells[1]?.centroid).toEqual({ x: 4, y: 4 });
  });

  it('does not let a later duplicate halve the region it lost', () => {
    const withDuplicate = voronoiCells(
      [
        { x: 4, y: 4 },
        { x: 4, y: 4 },
        { x: 7, y: 7 },
      ],
      SQUARE
    );
    const withoutDuplicate = voronoiCells(
      [
        { x: 4, y: 4 },
        { x: 7, y: 7 },
      ],
      SQUARE
    );

    expect(withDuplicate[0]?.area).toBeCloseTo(
      withoutDuplicate[0]?.area ?? 0,
      9
    );
    const total = withDuplicate.reduce((sum, cell) => sum + cell.area, 0);
    expect(total).toBeCloseTo(100, 6);
  });

  it('treats sites within the same-point threshold as duplicates', () => {
    const cells = voronoiCells(
      [
        { x: 4, y: 4 },
        { x: 4.0000000005, y: 4 },
      ],
      SQUARE
    );

    expect(cells[1]?.polygon).toEqual([]);
    expect(cells[0]?.area).toBe(100);
    expect(cells[0]?.neighbors).toEqual([]);
  });

  it('keeps sites just outside the same-point threshold apart', () => {
    const cells = voronoiCells(
      [
        { x: 4, y: 4 },
        { x: 4 + 1e-6, y: 4 },
      ],
      SQUARE
    );

    expect(cells[1]?.polygon.length).toBeGreaterThan(0);
    expect(cells[0]?.area).toBeCloseTo(40, 4);
    expect(cells[1]?.area).toBeCloseTo(60, 4);
  });

  it('lets a site outside the window own part of it', () => {
    const cells = voronoiCells(
      [
        { x: -4, y: 5 },
        { x: 5, y: 5 },
      ],
      SQUARE
    );

    expect(cells[0]?.area).toBeCloseTo(5, 9);
    expect(cells[0]?.neighbors).toEqual([1]);
    expect((cells[0]?.area ?? 0) + (cells[1]?.area ?? 0)).toBeCloseTo(100, 6);
  });

  it('gives an outside site nothing when a nearer one covers the window', () => {
    const cells = voronoiCells(
      [
        { x: 5, y: 5 },
        { x: 1000, y: 1000 },
      ],
      SQUARE
    );

    expect(cells[0]?.area).toBeCloseTo(100, 6);
    expect(cells[1]?.polygon).toEqual([]);
    expect(cells[1]?.centroid).toEqual({ x: 1000, y: 1000 });
  });

  it('gives every site an empty cell when the bounds are empty or inverted', () => {
    const sites = [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ];

    for (const bounds of [
      { minX: 0, minY: 0, maxX: 0, maxY: 10 },
      { minX: 0, minY: 0, maxX: 10, maxY: 0 },
      { minX: 10, minY: 0, maxX: 0, maxY: 10 },
      { minX: 0, minY: 10, maxX: 10, maxY: 0 },
    ]) {
      const cells = voronoiCells(sites, bounds);
      expect(cells.map((cell) => cell.polygon)).toEqual([[], []]);
      expect(cells.map((cell) => cell.area)).toEqual([0, 0]);
    }
  });

  it('works away from the origin as it does at it', () => {
    const offset = 1_000_000;
    const here = voronoiCells(
      [
        { x: 2, y: 5 },
        { x: 8, y: 5 },
      ],
      SQUARE
    );
    const faraway = voronoiCells(
      [
        { x: offset + 2, y: offset + 5 },
        { x: offset + 8, y: offset + 5 },
      ],
      {
        minX: offset,
        minY: offset,
        maxX: offset + 10,
        maxY: offset + 10,
      }
    );

    expect(faraway[0]?.area).toBeCloseTo(here[0]?.area ?? 0, 6);
    expect(faraway[0]?.neighbors).toEqual([1]);
    expect(faraway[1]?.neighbors).toEqual([0]);
  });

  it('closes the ring when the last corner lands back on the first', () => {
    const cells = voronoiCells(
      [
        { x: 0, y: 4 },
        { x: 4, y: 0 },
      ],
      SQUARE
    );

    expect(cells[0]?.polygon).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
    expect(cells[1]?.polygon).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    expect(cells[0]?.area).toBe(50);
    expect(cells[1]?.area).toBe(50);
    expect(cells[0]?.neighbors).toEqual([1]);
    expect(cells[1]?.neighbors).toEqual([0]);
  });

  it('reports a cell pinched flat against the bounds as a zero-area edge', () => {
    const cells = voronoiCells(
      [
        { x: -1, y: 5 },
        { x: 1, y: 5 },
      ],
      SQUARE
    );

    expect(cells[0]?.polygon).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
    ]);
    expect(cells[0]?.area).toBe(0);
    expect(cells[0]?.centroid).toEqual({ x: 0, y: 5 });
    expect(cells[1]?.area).toBe(100);
  });

  it('does not add a corner where a bisector only grazes the ring', () => {
    const cells = voronoiCells(
      [
        { x: 4, y: 1 },
        { x: 4.5, y: 6.5 },
        { x: 4.5, y: 6.5 },
        { x: 1.5, y: 7 },
      ],
      SQUARE
    );

    expect(cells.map((cell) => cell.polygon.length)).toEqual([5, 4, 0, 4]);
    expect(cells[3]?.neighbors).toEqual([0, 1]);
    expect(cells.reduce((sum, cell) => sum + cell.area, 0)).toBeCloseTo(100, 9);
  });

  it('handles a grid of sites, where every bisector is a shared corner', () => {
    const cells = voronoiCells(
      [
        { x: 2.5, y: 2.5 },
        { x: 7.5, y: 2.5 },
        { x: 2.5, y: 7.5 },
        { x: 7.5, y: 7.5 },
      ],
      SQUARE
    );

    for (const cell of cells) {
      expect(cell.polygon).toHaveLength(4);
      expect(cell.area).toBeCloseTo(25, 9);
    }
    expect(cells[0]?.neighbors).toEqual([1, 2]);
    expect(cells[3]?.neighbors).toEqual([1, 2]);
  });
});

describe('voronoi/voronoiSiteIndexAt', () => {
  it('returns the nearest site', () => {
    const sites = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
    ];

    expect(voronoiSiteIndexAt(sites, 1, 1)).toBe(0);
    expect(voronoiSiteIndexAt(sites, 9, 1)).toBe(1);
    expect(voronoiSiteIndexAt(sites, 1, 9)).toBe(2);
  });

  it('breaks an exact tie toward the lower index', () => {
    const sites = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];

    expect(voronoiSiteIndexAt(sites, 5, 0)).toBe(0);
    expect(voronoiSiteIndexAt(sites, 5, 3)).toBe(0);
  });

  it('returns -1 with no sites', () => {
    expect(voronoiSiteIndexAt([], 1, 1)).toBe(-1);
  });

  it('uses the earlier site for near-duplicate points', () => {
    const sites = [
      { x: 0, y: 0 },
      { x: 5e-10, y: 0 },
    ];

    expect(voronoiSiteIndexAt(sites, 5e-10, 0)).toBe(0);
  });

  it('measures distance rather than a coordinate difference', () => {
    const sites = [
      { x: 4, y: 100 },
      { x: 0, y: 0 },
    ];

    expect(voronoiSiteIndexAt(sites, 5, 0)).toBe(1);
  });
});

describe('voronoi/relaxVoronoiSites', () => {
  it('moves each site to its cell centroid', () => {
    const sites = [
      { x: 1, y: 1 },
      { x: 9, y: 9 },
    ];
    const cells = voronoiCells(sites, SQUARE);
    const relaxed = relaxVoronoiSites(sites, SQUARE);

    expect(relaxed[0]?.x).toBeCloseTo(cells[0]?.centroid.x ?? 0, 9);
    expect(relaxed[0]?.y).toBeCloseTo(cells[0]?.centroid.y ?? 0, 9);
    expect(relaxed[1]?.x).toBeCloseTo(cells[1]?.centroid.x ?? 0, 9);
  });

  it('evens the regions out', () => {
    const sites = scatter(60, 37);
    const spread = (points: VoronoiPoint[]) => {
      const areas = voronoiCells(points, SQUARE).map((cell) => cell.area);
      const mean = areas.reduce((sum, area) => sum + area, 0) / areas.length;
      return Math.sqrt(
        areas.reduce((sum, area) => sum + (area - mean) ** 2, 0) / areas.length
      );
    };

    expect(spread(relaxVoronoiSites(sites, SQUARE, 3))).toBeLessThan(
      spread([...sites]) * 0.6
    );
  });

  it('keeps relaxed sites inside the bounds', () => {
    const sites = [
      { x: -2, y: -2 },
      { x: 14, y: 5 },
      { x: 5, y: 5 },
    ];

    for (const site of relaxVoronoiSites(sites, SQUARE, 4)) {
      expect(site.x).toBeGreaterThanOrEqual(SQUARE.minX);
      expect(site.x).toBeLessThanOrEqual(SQUARE.maxX);
      expect(site.y).toBeGreaterThanOrEqual(SQUARE.minY);
      expect(site.y).toBeLessThanOrEqual(SQUARE.maxY);
    }
  });

  it('clamps a centroid that rounds past the edge back onto it', () => {
    const sites = [
      { x: 6.161233405582607, y: 11.755786845460534 },
      { x: 4.739579544402659, y: 13.362506292760372 },
      { x: -1.444252827204764, y: 9.784156447276473 },
    ];

    expect(voronoiCells(sites, SQUARE)[1]?.centroid.y).toBeGreaterThan(
      SQUARE.maxY
    );

    const relaxed = relaxVoronoiSites(sites, SQUARE, 1);

    expect(relaxed[1]?.y).toBe(10);
    expect(relaxed[1]?.x).toBeCloseTo(2.5581, 4);
  });

  it('leaves a site with no region where it is', () => {
    const sites = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];

    expect(relaxVoronoiSites(sites, SQUARE, 2)[1]).toEqual({ x: 5, y: 5 });
  });

  it('copies the input for zero or negative iterations', () => {
    const sites = [{ x: 1, y: 2 }];

    for (const iterations of [0, -1]) {
      const relaxed = relaxVoronoiSites(sites, SQUARE, iterations);
      expect(relaxed).toEqual(sites);
      expect(relaxed[0]).not.toBe(sites[0]);
    }
  });

  it('runs one pass by default', () => {
    const sites = scatter(15, 43);

    expect(relaxVoronoiSites(sites, SQUARE)).toEqual(
      relaxVoronoiSites(sites, SQUARE, 1)
    );
    expect(relaxVoronoiSites(sites, SQUARE, 2)).not.toEqual(
      relaxVoronoiSites(sites, SQUARE, 1)
    );
  });

  it('does not mutate the sites it was given', () => {
    const sites = scatter(10, 47);
    const before = structuredClone(sites);
    relaxVoronoiSites(sites, SQUARE, 3);
    expect(sites).toEqual(before);
  });

  it('is deterministic', () => {
    const sites = scatter(30, 53);
    expect(relaxVoronoiSites(sites, SQUARE, 3)).toEqual(
      relaxVoronoiSites(sites, SQUARE, 3)
    );
  });
});

/** Even-odd ray cast, with the boundary counted as inside. */
function pointInPolygon(
  polygon: VoronoiPoint[],
  x: number,
  y: number
): boolean {
  let inside = false;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]!;
    const next = polygon[(index + 1) % polygon.length]!;
    const straddles = current.y > y !== next.y > y;
    if (!straddles) continue;
    const crossX =
      current.x +
      ((y - current.y) / (next.y - current.y)) * (next.x - current.x);
    if (x < crossX) inside = !inside;
  }
  return inside;
}
