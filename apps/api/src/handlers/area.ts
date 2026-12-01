import { COARSEST_RESOLUTION, resolutionForZoom } from "@isp-map/core";
import { ispHomesIn } from "@isp-map/db";
import type { AreaIspsAnswer, AreaQuery } from "@isp-map/validation";
import { getHexagonAreaAvg } from "h3-js";
import { type Answer, FOREVER, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { type Bounds, cellsForBounds } from "../lib/tile-geometry.ts";

// A view needing more cells than this is read at a coarser resolution, so a
// big screen stays one quick query.
const MOST_CELLS = 5000;

function areaKm2(b: Bounds): number {
  const middle = ((b.north + b.south) / 2) * (Math.PI / 180);
  return (b.east - b.west) * 111 * Math.cos(middle) * (b.north - b.south) * 111;
}

/** The cells over a view: at its zoom's resolution, or coarser until there are few enough. */
function viewCells(view: AreaQuery): string[] {
  const area = areaKm2(view);
  let resolution = resolutionForZoom(view.zoom);
  while (
    resolution > COARSEST_RESOLUTION &&
    area / getHexagonAreaAvg(resolution, "km2") > MOST_CELLS
  ) {
    resolution -= 1;
  }
  return cellsForBounds(view, resolution);
}

/** The ground ISPs with homes in the map's view, the most first, for the picker's "In this area". */
export async function areaIsps(
  deps: Deps,
  vintageId: string,
  view: AreaQuery,
): Promise<Answer> {
  const vintage = await deps.vintages.find(vintageId);
  if (!vintage) return refusal("unknownVintage");
  const cells = viewCells(view).map((cell) => BigInt(`0x${cell}`));
  const rows = await ispHomesIn(deps.db, vintage.schema, cells);
  const body: AreaIspsAnswer = rows.map((row) => ({
    id: row.ispId,
    homes: row.homes,
  }));
  return { code: 200, body, maxAge: FOREVER };
}
