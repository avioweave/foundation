import { describe, expect, it } from 'vitest';
import * as voronoi from './index.ts';
import { relaxVoronoiSites, voronoiCells, voronoiSiteIndexAt } from './core.ts';

describe('voronoi/index', () => {
  it('re-exports the diagram helpers', () => {
    expect(voronoi.voronoiCells).toBe(voronoiCells);
    expect(voronoi.voronoiSiteIndexAt).toBe(voronoiSiteIndexAt);
    expect(voronoi.relaxVoronoiSites).toBe(relaxVoronoiSites);
  });

  it('builds a diagram through the public entry point', () => {
    const cells = voronoi.voronoiCells(
      [
        { x: 1, y: 1 },
        { x: 3, y: 3 },
      ],
      { minX: 0, minY: 0, maxX: 4, maxY: 4 }
    );

    expect(cells).toHaveLength(2);
    expect(cells[0]?.area).toBeCloseTo(8, 9);
    expect(cells[1]?.area).toBeCloseTo(8, 9);
    expect(cells[0]?.neighbors).toEqual([1]);
  });
});
