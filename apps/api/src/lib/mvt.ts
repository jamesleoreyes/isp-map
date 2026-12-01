import type { CellShare } from "@isp-map/db";
import vtpbf, { type TileFeature } from "vt-pbf";
import { cellRing, EXTENT } from "./tile-geometry.ts";

/** The one layer in every tile. The site's map draws it. */
export const CELLS_LAYER = "cells";

/**
 * A tile of cells, each with: h3 (its id, which the map keys hover on), s
 * (the share of homes that match, 0 to 100), n (homes), m (matching homes)
 * and b (the best download tier there).
 */
export function encodeCells(
  z: number,
  x: number,
  y: number,
  cells: readonly CellShare[],
): Uint8Array {
  const features: TileFeature[] = cells.map((cell) => ({
    type: 3,
    geometry: [cellRing(cell.h3, z, x, y)],
    tags: {
      h3: cell.h3,
      s: cell.homes > 0 ? Math.round((100 * cell.matched) / cell.homes) : 0,
      n: cell.homes,
      m: cell.matched,
      b: cell.best,
    },
  }));
  return vtpbf.fromGeojsonVt(
    { [CELLS_LAYER]: { features } },
    { version: 2, extent: EXTENT },
  );
}
