// src/math/core.ts
var DEGREES_PER_HALF_TURN = 180;
var FULL_TURN = 2;
var RADIANS_PER_TURN = Math.PI * FULL_TURN;
var EAST_TO_SOUTH = degreesToRadians(45);
var SOUTH_TO_WEST = degreesToRadians(135);
var WEST_TO_NORTH = degreesToRadians(225);
var NORTH_TO_EAST = degreesToRadians(315);
var NORTH = "N";
var EAST = "E";
var SOUTH = "S";
var WEST = "W";
function degreesToRadians(degrees) {
  return degrees * (Math.PI / DEGREES_PER_HALF_TURN);
}
function wrapRadians(radians) {
  let normalizedRadians = radians % RADIANS_PER_TURN;
  if (normalizedRadians < 0) normalizedRadians += RADIANS_PER_TURN;
  return normalizedRadians || 0;
}
function cardinalFromAngle(radians) {
  const normalized = wrapRadians(radians);
  if (normalized < EAST_TO_SOUTH || normalized >= NORTH_TO_EAST) return EAST;
  if (normalized < SOUTH_TO_WEST) return SOUTH;
  if (normalized < WEST_TO_NORTH) return WEST;
  return NORTH;
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function fract(value) {
  return value - Math.floor(value);
}
function lerp(start, end, amount) {
  return start + (end - start) * amount;
}
function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export {
  degreesToRadians,
  wrapRadians,
  cardinalFromAngle,
  clamp,
  fract,
  lerp,
  smoothstep
};
