import { gzipSync } from "node:zlib";
import { type Filter, filterQuery, resolutionForZoom } from "@isp-map/core";
import type { TileParams } from "@isp-map/validation";
import { type Answer, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { encodeCells } from "../lib/mvt.ts";
import { filterShares } from "../lib/shares.ts";
import { cellsForTile } from "../lib/tile-geometry.ts";
import { filterIspIds } from "../lib/vintages.ts";

/** A tile, gzipped, as it is kept and sent. */
export type Tile = { kind: "tile"; gzipped: Uint8Array; cached: boolean };

/**
 * One map tile: the cells at the zoom's resolution that reach into it, each
 * with its share of homes that match the filter, from any of its ISPs. Kept
 * in memory by its address, which names the vintage, so a tile is only ever
 * built once.
 */
export async function tile(
  deps: Deps,
  params: TileParams,
  filter: Filter,
): Promise<Tile | Answer> {
  const vintage = await deps.vintages.find(params.vintage);
  if (!vintage) return refusal("unknownVintage");
  const ispIds = await filterIspIds(deps.vintages, vintage.schema, filter);
  if (ispIds === null) return refusal("unknownIsp");
  const { z, x, y } = params;
  const key = `${vintage.id}/${z}/${x}/${y}?${filterQuery(filter)}`;
  const hit = deps.tiles.get(key);
  if (hit) return { kind: "tile", gzipped: hit, cached: true };

  const cells = cellsForTile(z, x, y, resolutionForZoom(z));
  const shares = await filterShares(
    deps.db,
    vintage.schema,
    cells.map((cell) => BigInt(`0x${cell}`)),
    ispIds,
    filter,
  );
  const gzipped = gzipSync(encodeCells(z, x, y, shares));
  deps.tiles.set(key, gzipped);
  return { kind: "tile", gzipped, cached: false };
}
