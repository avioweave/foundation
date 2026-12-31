export interface ScatterBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleExclusionZone {
  type: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface PolygonExclusionZone {
  type: 'polygon';
  points: ReadonlyArray<{ x: number; z: number }>;
}

export type ExclusionZone = CircleExclusionZone | PolygonExclusionZone;

export interface ScatterPlacement {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
  seed: number;
}

export interface ScatterOptions {
  /** World-space rectangle to scatter within; upper edges are exclusive. */
  bounds: ScatterBounds;
  /** World-anchored grid spacing (also the Poisson-disc minDistance when mode is 'poisson'). */
  spacing: number;
  /** Must tolerate samples slightly outside bounds (used for slope gradients). */
  sampleHeight: (x: number, z: number) => number;
  /** Base seed; same seed + same inputs always produces the same placements. */
  seed: number;
  /** Candidate-generation strategy. Defaults to 'grid'. */
  mode?: 'grid' | 'poisson';
  /** Inclusive elevation band in world units (meters). Defaults to unbounded. */
  elevationBand?: readonly [number, number];
  /** Inclusive slope range, rise/run (not degrees). Defaults to [0, Infinity]. */
  slopeRange?: readonly [number, number];
  /** Polygons/circles a placement must not land inside. */
  exclusionZones?: readonly ExclusionZone[];
  /** Per-candidate keep probability in [0, 1]. Defaults to 1 (always keep). */
  density?: number;
  /** Maximum world-unit position jitter applied to each axis. Defaults to 0. */
  jitter?: number;
  /** Uniform scale range a placement is drawn from. Defaults to [1, 1]. */
  scaleRange?: readonly [number, number];
  /** Randomize rotationY in [0, 2*PI). Defaults to true. */
  rotationJitter?: boolean;
}
