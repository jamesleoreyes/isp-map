import { gzipSync } from "node:zlib";
import {
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  filterQuery,
  resolutionForZoom,
} from "@isp-map/core";
import { cellShares } from "@isp-map/db";
import type { TileParams } from "@isp-map/validation";
import { type Answer, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { encodeCells } from "../lib/mvt.ts";
import { cellsForTile } from "../lib/tile-geometry.ts";

/** A tile, gzipped, as it is kept and sent. */
export type Tile = { kind: "tile"; gzipped: Uint8Array; cached: boolean };

/**
 * One map tile: the cells at the zoom's resolution that reach into it, each
 * with its share of homes that match the filter. Kept in memory by its
 * address, which names the vintage, so a tile is only ever built once.
 */
export async function tile(
  deps: Deps,
  params: TileParams,
  filter: Filter,
): Promise<Tile | Answer> {
  const vintage = await deps.vintages.find(params.vintage);
  if (!vintage) return refusal("unknownVintage");
  let ispId = 0;
  if (filter.isp) {
    const isp = await deps.vintages.ispBySlug(vintage.schema, filter.isp);
    if (!isp) return refusal("unknownIsp");
    ispId = isp.ispId;
  }
  const { z, x, y } = params;
  const key = `${vintage.id}/${z}/${x}/${y}?${filterQuery(filter)}`;
  const hit = deps.tiles.get(key);
  if (hit) return { kind: "tile", gzipped: hit, cached: true };

  const cells = cellsForTile(z, x, y, resolutionForZoom(z));
  const shares = await cellShares(deps.db, vintage.schema, {
    cells: cells.map((cell) => BigInt(`0x${cell}`)),
    ispId,
    mask: filterMask(filter),
    minDown: filterMinDown(filter),
    minUp: filterMinUp(filter),
  });
  const gzipped = gzipSync(encodeCells(z, x, y, shares));
  deps.tiles.set(key, gzipped);
  return { kind: "tile", gzipped, cached: false };
}
