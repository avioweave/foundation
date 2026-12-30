import { describe, expectTypeOf, it } from 'vitest';
import type {
  FacingPositionLike,
  GpsLike,
  WorldPositionLike,
} from './types.ts';

describe('position/types', () => {
  it('defines a world coordinate pair', () => {
    expectTypeOf<WorldPositionLike>().toEqualTypeOf<{
      x: number;
      y: number;
    }>();
  });

  it('includes a world position with an optional facing angle', () => {
    expectTypeOf<FacingPositionLike>().toMatchTypeOf<{
      x: number;
      y: number;
      facing?: number;
    }>();
  });

  it('defines a latitude and longitude pair', () => {
    expectTypeOf<GpsLike>().toEqualTypeOf<{
      latitude: number;
      longitude: number;
    }>();
  });
});
