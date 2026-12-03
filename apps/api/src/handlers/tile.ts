import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { type Filter, filterQuery, resolutionForZoom } from "@isp-map/core";
import type { TileParams } from "@isp-map/validation";
import { type Answer, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { buildOnce, refusedAnswer, type Timing, timed } from "../lib/builds.ts";
import { Refused } from "../lib/gate.ts";
import { encodeCells } from "../lib/mvt.ts";
import { filterShares } from "../lib/shares.ts";
import { cellsForTile } from "../lib/tile-geometry.ts";
import { filterIspIds } from "../lib/vintages.ts";

// On libuv's threads, so a big tile doesn't hold up every other request.
const gzipped = promisify(gzip);

/** A tile, gzipped, as it is kept and sent: from memory, built, or built for another caller too. */
export type Tile = {
  kind: "tile";
  gzipped: Uint8Array;
  outcome: "cached" | "built" | "shared";
  timing?: Timing;
};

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
  signal?: AbortSignal,
): Promise<Tile | Answer> {
  const vintage = await deps.vintages.find(params.vintage);
  if (!vintage) return refusal("unknownVintage");
  const ispIds = await filterIspIds(deps.vintages, vintage.schema, filter);
  if (ispIds === null) return refusal("unknownIsp");
  const { z, x, y } = params;
  const key = `${vintage.id}/${z}/${x}/${y}?${filterQuery(filter)}`;
  const hit = deps.tiles.get(key);
  if (hit) return { kind: "tile", gzipped: hit, outcome: "cached" };

  const make = () => {
    const started = performance.now();
    const cells = cellsForTile(z, x, y, resolutionForZoom(z));
    const ids = cells.map((cell) => BigInt(`0x${cell}`));
    return timed(
      () => filterShares(deps.db, vintage.schema, ids, ispIds, filter),
      async (shares) => {
        const bytes = await gzipped(encodeCells(z, x, y, shares));
        deps.tiles.set(key, bytes);
        return bytes;
      },
      started,
    );
  };
  try {
    const built = await buildOnce(deps.builds, key, make, signal);
    return {
      kind: "tile",
      gzipped: built.value,
      outcome: built.shared ? "shared" : "built",
      timing: built.timing,
    };
  } catch (error) {
    if (error instanceof Refused) return refusedAnswer(error);
    throw error;
  }
}
