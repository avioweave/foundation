export type WorldPositionLike = {
  x: number;
  y: number;
};

export type FacingPositionLike = WorldPositionLike & {
  facing?: number;
};

export type GpsLike = {
  latitude: number;
  longitude: number;
};
