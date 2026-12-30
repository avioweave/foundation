import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  cardinalFromAngle,
  clamp,
  degreesToRadians,
  fract,
  lerp,
  smoothstep,
  type CardinalDirection,
  wrapRadians,
} from './core.ts';

describe('math/core', () => {
  it('defines the four-cardinal direction union', () => {
    expectTypeOf<CardinalDirection>().toEqualTypeOf<'N' | 'S' | 'E' | 'W'>();
  });

  it('converts degree values to radians', () => {
    expect(degreesToRadians(0)).toBe(0);
    expect(degreesToRadians(180)).toBeCloseTo(Math.PI);
    expect(degreesToRadians(360)).toBeCloseTo(Math.PI * 2);
  });

  it('wraps arbitrary angles into a single turn', () => {
    expect(wrapRadians(0)).toBe(0);
    expect(wrapRadians(Math.PI * 2)).toBe(0);
    expect(wrapRadians(Math.PI * 2 + 1)).toBeCloseTo(1);
    expect(wrapRadians(-Math.PI * 4)).toBe(0);
    expect(wrapRadians(-Math.PI / 2)).toBeCloseTo(Math.PI * 1.5);
  });

  it('maps normalized angles to east, south, west, and north', () => {
    expect(cardinalFromAngle(0)).toBe('E');
    expect(cardinalFromAngle(Math.PI / 2)).toBe('S');
    expect(cardinalFromAngle(Math.PI)).toBe('W');
    expect(cardinalFromAngle(Math.PI * 1.5)).toBe('N');
  });

  it('wraps negative and multi-turn angles before resolving the cardinal', () => {
    expect(cardinalFromAngle(-Math.PI / 2)).toBe('N');
    expect(cardinalFromAngle(Math.PI * 2 + Math.PI / 2)).toBe('S');
  });

  it('uses inclusive lower bounds and an exclusive upper bound for each quadrant', () => {
    expect(cardinalFromAngle(degreesToRadians(44.999))).toBe('E');
    expect(cardinalFromAngle(degreesToRadians(45))).toBe('S');
    expect(cardinalFromAngle(degreesToRadians(134.999))).toBe('S');
    expect(cardinalFromAngle(degreesToRadians(135))).toBe('W');
    expect(cardinalFromAngle(degreesToRadians(224.999))).toBe('W');
    expect(cardinalFromAngle(degreesToRadians(225))).toBe('N');
    expect(cardinalFromAngle(degreesToRadians(314.999))).toBe('N');
    expect(cardinalFromAngle(degreesToRadians(315))).toBe('E');
  });

  it('bounds values to the provided range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('returns the fractional portion of a number', () => {
    expect(fract(3.75)).toBeCloseTo(0.75);
    expect(fract(-2.25)).toBeCloseTo(0.75);
    expect(fract(4)).toBe(0);
    expect(fract(-4)).toBe(0);
  });

  it('interpolates between start and end', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, -0.5)).toBe(5);
    expect(lerp(10, 20, 1.5)).toBe(25);
  });

  it('smoothly eases values through the 0..1 interval', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });
});
