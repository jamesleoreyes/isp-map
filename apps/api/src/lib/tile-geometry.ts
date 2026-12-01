import { cellToBoundary, getHexagonEdgeLengthAvg, polygonToCells } from "h3-js";

/** Tile units per side, as Mapbox vector tiles use. */
export const EXTENT = 4096;

const MAX_LAT = 85.05112878;

export type Bounds = {
  west: number;
  south: number;
  east: number;
  north: number;
};

function lonOf(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}

function latOf(y: number, z: number): number {
  const n = Math.PI * (1 - (2 * y) / 2 ** z);
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
}

/** A tile's edges in degrees. */
export function tileBounds(z: number, x: number, y: number): Bounds {
  return {
    west: lonOf(x, z),
    east: lonOf(x + 1, z),
    north: latOf(y, z),
    south: latOf(y + 1, z),
  };
}

/**
 * A box's outline with a point at least every degree. H3 joins a polygon's
 * points with great circles, which bow toward the pole: across a zoom-3
 * tile, a bottom edge with only its corners would bow 200 km into the tile
 * and leave its cells out.
 */
function boxRing(b: Bounds): number[][] {
  const steps = Math.max(1, Math.ceil(b.east - b.west));
  const ring: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    ring.push([b.west + ((b.east - b.west) * i) / steps, b.south]);
  }
  for (let i = steps; i >= 0; i--) {
    ring.push([b.west + ((b.east - b.west) * i) / steps, b.north]);
  }
  ring.push([b.west, b.south]);
  return ring;
}

/** The cells at a resolution whose shapes may reach into a tile. */
export function cellsForTile(
  z: number,
  x: number,
  y: number,
  resolution: number,
): string[] {
  return cellsForBounds(tileBounds(z, x, y), resolution);
}

/**
 * The cells at a resolution whose shapes may reach into a box: those whose
 * centres are inside the box grown by about two cells on each side. The
 * growth stops at the antimeridian, where tiles meet anyway.
 */
export function cellsForBounds(b: Bounds, resolution: number): string[] {
  const km = 2 * getHexagonEdgeLengthAvg(resolution, "km");
  const dLat = km / 111;
  const poleward = Math.max(Math.abs(b.north), Math.abs(b.south)) + dLat;
  const cos = Math.max(
    0.05,
    Math.cos((Math.min(poleward, 89) * Math.PI) / 180),
  );
  const dLon = km / (111 * cos);
  const grown: Bounds = {
    west: Math.max(-180, b.west - dLon),
    east: Math.min(180, b.east + dLon),
    south: Math.max(-MAX_LAT, b.south - dLat),
    north: Math.min(MAX_LAT, b.north + dLat),
  };
  return polygonToCells([boxRing(grown)], resolution, true);
}

function signedArea(ring: number[][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1 = 0, y1 = 0] = ring[i] ?? [];
    const [x2 = 0, y2 = 0] = ring[i + 1] ?? [];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Longitudes on one side of the antimeridian, the side the tile is on. */
function unwrap(points: number[][], tileWest: number): number[][] {
  const lons = points.map(([lon = 0]) => lon);
  if (Math.max(...lons) - Math.min(...lons) <= 180) return points;
  const east = tileWest >= 0;
  return points.map(([lon = 0, lat = 0]) => [
    east && lon < 0 ? lon + 360 : !east && lon > 0 ? lon - 360 : lon,
    lat,
  ]);
}

/**
 * A cell's outline in a tile's units: a closed ring, wound clockwise as the
 * vector tile spec wants an outer ring (y grows downward).
 */
export function cellRing(
  cell: string,
  z: number,
  x: number,
  y: number,
): number[][] {
  const world = 2 ** z;
  const points = unwrap(cellToBoundary(cell, true), lonOf(x, z));
  const ring = points.map(([lon = 0, lat = 0]) => {
    const latRad = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180;
    const px = ((lon + 180) / 360) * world;
    const py =
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      world;
    return [Math.round((px - x) * EXTENT), Math.round((py - y) * EXTENT)];
  });
  return signedArea(ring) < 0 ? ring.reverse() : ring;
}
