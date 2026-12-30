export type CardinalDirection = 'N' | 'S' | 'E' | 'W';

const DEGREES_PER_HALF_TURN = 180;
const FULL_TURN = 2;
const RADIANS_PER_TURN = Math.PI * FULL_TURN;
const EAST_TO_SOUTH = degreesToRadians(45);
const SOUTH_TO_WEST = degreesToRadians(135);
const WEST_TO_NORTH = degreesToRadians(225);
const NORTH_TO_EAST = degreesToRadians(315);

const NORTH = 'N';
const EAST = 'E';
const SOUTH = 'S';
const WEST = 'W';

export function degreesToRadians(degrees: number): number {
  return degrees * (Math.PI / DEGREES_PER_HALF_TURN);
}

export function wrapRadians(radians: number): number {
  let normalizedRadians = radians % RADIANS_PER_TURN;
  if (normalizedRadians < 0) normalizedRadians += RADIANS_PER_TURN;
  return normalizedRadians || 0;
}

export function cardinalFromAngle(radians: number): CardinalDirection {
  const normalized = wrapRadians(radians);
  if (normalized < EAST_TO_SOUTH || normalized >= NORTH_TO_EAST) return EAST;
  if (normalized < SOUTH_TO_WEST) return SOUTH;
  if (normalized < WEST_TO_NORTH) return WEST;
  return NORTH;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function fract(value: number): number {
  return value - Math.floor(value);
}

export function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

export function smoothstep(
  edge0: number,
  edge1: number,
  value: number
): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
