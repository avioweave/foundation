import {
  clamp
} from "./chunk-S66FVCB7.js";

// src/voronoi/core.ts
var SAME_POINT = 1e-9;
var ON_EDGE = 1e-9;
function boundsPolygon(bounds) {
  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY }
  ];
}
function doubleSignedArea(polygon) {
  let total = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    total += current.x * next.y - next.x * current.y;
  }
  return total;
}
function clipToBisector(polygon, keep, against) {
  const normalX = against.x - keep.x;
  const normalY = against.y - keep.y;
  const offset = (normalX * (keep.x + against.x) + normalY * (keep.y + against.y)) / 2;
  const clipped = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    const currentGap = offset - (normalX * current.x + normalY * current.y);
    const nextGap = offset - (normalX * next.x + normalY * next.y);
    const currentInside = currentGap >= -ON_EDGE;
    const nextInside = nextGap >= -ON_EDGE;
    if (currentInside) clipped.push(current);
    if (currentInside !== nextInside) {
      const along = currentGap / (currentGap - nextGap);
      clipped.push({
        x: current.x + (next.x - current.x) * along,
        y: current.y + (next.y - current.y) * along
      });
    }
  }
  return clipped;
}
function dropRepeatedCorners(polygon) {
  const kept = [];
  for (const point of polygon) {
    const previous = kept[kept.length - 1];
    if (previous !== void 0 && Math.abs(previous.x - point.x) <= SAME_POINT && Math.abs(previous.y - point.y) <= SAME_POINT) {
      continue;
    }
    kept.push(point);
  }
  const first = kept[0];
  const last = kept[kept.length - 1];
  if (kept.length > 1 && first !== void 0 && last !== void 0 && Math.abs(first.x - last.x) <= SAME_POINT && Math.abs(first.y - last.y) <= SAME_POINT) {
    kept.pop();
  }
  return kept;
}
function centroidOf(polygon) {
  const doubled = doubleSignedArea(polygon);
  const area = Math.abs(doubled) / 2;
  if (area === 0) {
    let sumX2 = 0;
    let sumY2 = 0;
    for (const point of polygon) {
      sumX2 += point.x;
      sumY2 += point.y;
    }
    return {
      area: 0,
      centroid: { x: sumX2 / polygon.length, y: sumY2 / polygon.length }
    };
  }
  let sumX = 0;
  let sumY = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    const cross = current.x * next.y - next.x * current.y;
    sumX += (current.x + next.x) * cross;
    sumY += (current.y + next.y) * cross;
  }
  return {
    area,
    centroid: { x: sumX / (3 * doubled), y: sumY / (3 * doubled) }
  };
}
var SAME_DISTANCE = 1e-7;
function neighborsOf(polygon, sites, index) {
  const site = sites[index];
  const found = /* @__PURE__ */ new Set();
  for (let corner = 0; corner < polygon.length; corner += 1) {
    const current = polygon[corner];
    const next = polygon[(corner + 1) % polygon.length];
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    const own = Math.hypot(site.x - midX, site.y - midY);
    const tolerance = SAME_DISTANCE * Math.max(1, own);
    let best = -1;
    let bestDistance = Infinity;
    for (let other = 0; other < sites.length; other += 1) {
      if (other === index) continue;
      if (isDuplicateOfEarlier(sites, other)) continue;
      const candidate = sites[other];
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
function isDuplicateOfEarlier(sites, index) {
  const site = sites[index];
  for (let earlier = 0; earlier < index; earlier += 1) {
    const other = sites[earlier];
    if (Math.abs(other.x - site.x) <= SAME_POINT && Math.abs(other.y - site.y) <= SAME_POINT) {
      return true;
    }
  }
  return false;
}
function voronoiCells(sites, bounds) {
  const degenerate = bounds.maxX <= bounds.minX || bounds.maxY <= bounds.minY;
  const frame = boundsPolygon(bounds);
  return sites.map((site, index) => {
    const empty = {
      index,
      site: { x: site.x, y: site.y },
      polygon: [],
      neighbors: [],
      area: 0,
      centroid: { x: site.x, y: site.y }
    };
    if (degenerate || isDuplicateOfEarlier(sites, index)) return empty;
    let polygon = frame;
    for (let other = 0; other < sites.length; other += 1) {
      if (other === index) continue;
      const against = sites[other];
      if (Math.abs(against.x - site.x) <= SAME_POINT && Math.abs(against.y - site.y) <= SAME_POINT) {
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
      centroid
    };
  });
}
function voronoiSiteIndexAt(sites, x, y) {
  let best = -1;
  let bestDistance = Infinity;
  for (let index = 0; index < sites.length; index += 1) {
    if (isDuplicateOfEarlier(sites, index)) continue;
    const site = sites[index];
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
function clampToBounds(point, bounds) {
  return {
    x: clamp(point.x, bounds.minX, bounds.maxX),
    y: clamp(point.y, bounds.minY, bounds.maxY)
  };
}
function relaxVoronoiSites(sites, bounds, iterations = 1) {
  let current = sites.map((site) => ({
    x: site.x,
    y: site.y
  }));
  for (let pass = 0; pass < iterations; pass += 1) {
    current = voronoiCells(current, bounds).map(
      (cell) => cell.polygon.length === 0 ? cell.site : clampToBounds(cell.centroid, bounds)
    );
  }
  return current;
}

export {
  voronoiCells,
  voronoiSiteIndexAt,
  relaxVoronoiSites
};
