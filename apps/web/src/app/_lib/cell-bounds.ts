import type { MapRef } from "react-map-gl/mapbox";
import type { Bounds } from "./camera";
import { CELLS_LAYER } from "./coverage-buffer";

type MapInstance = ReturnType<MapRef["getMap"]>;

/** A feature as a tile holds it; Mapbox's types leave its geometry out. */
type Piece = { geometry: { type: string; coordinates?: unknown } };

/** Widens a box to take in every [longitude, latitude] in a geometry's nested coordinates. */
function widen(box: number[], coordinates: unknown): void {
  const [x, y] = coordinates as number[];
  if (typeof x === "number" && typeof y === "number") {
    box[0] = Math.min(box[0] ?? x, x);
    box[1] = Math.min(box[1] ?? y, y);
    box[2] = Math.max(box[2] ?? x, x);
    box[3] = Math.max(box[3] ?? y, y);
    return;
  }
  for (const inner of coordinates as unknown[]) widen(box, inner);
}

/**
 * The box around a cell as the map's loaded tiles draw it. A tile's edge
 * can cut a cell in pieces, so it takes in every piece, from every tile.
 */
export function cellBounds(
  map: MapInstance,
  source: string,
  h3: string,
): Bounds | null {
  const box: number[] = [];
  const pieces = map.querySourceFeatures(source, {
    sourceLayer: CELLS_LAYER,
    filter: ["==", ["get", "h3"], h3],
  });
  for (const piece of pieces) {
    const { geometry } = piece as unknown as Piece;
    if (geometry.type === "Polygon" || geometry.type === "MultiPolygon") {
      widen(box, geometry.coordinates);
    }
  }
  const [west, south, east, north] = box;
  if (west === undefined || south === undefined) return null;
  if (east === undefined || north === undefined) return null;
  return [
    [west, south],
    [east, north],
  ];
}
