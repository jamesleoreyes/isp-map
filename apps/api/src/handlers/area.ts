import { COARSEST_RESOLUTION, resolutionForZoom } from "@isp-map/core";
import { ispHomesIn } from "@isp-map/db";
import type { AreaIspsAnswer, AreaQuery } from "@isp-map/validation";
import { getHexagonAreaAvg } from "h3-js";
import { type Answer, FOREVER, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { buildOnce, refusedAnswer, timed } from "../lib/builds.ts";
import { Refused } from "../lib/gate.ts";
import { type Bounds, cellsForBounds } from "../lib/tile-geometry.ts";

// A view needing more cells than this is read at a coarser resolution, so a
// big screen stays one quick query.
const MOST_CELLS = 5000;

function areaKm2(b: Bounds): number {
  const middle = ((b.north + b.south) / 2) * (Math.PI / 180);
  return (b.east - b.west) * 111 * Math.cos(middle) * (b.north - b.south) * 111;
}

/** The resolution a view is read at: its zoom's, or coarser until it needs few enough cells. */
function viewResolution(view: AreaQuery): number {
  const area = areaKm2(view);
  let resolution = resolutionForZoom(view.zoom);
  while (
    resolution > COARSEST_RESOLUTION &&
    area / getHexagonAreaAvg(resolution, "km2") > MOST_CELLS
  ) {
    resolution -= 1;
  }
  return resolution;
}

function answer(body: AreaIspsAnswer, outcome: string): Answer {
  return { code: 200, body, maxAge: FOREVER, outcome };
}

/** The ground ISPs with homes in the map's view, the most first, for the picker's "In this area". */
export async function areaIsps(
  deps: Deps,
  vintageId: string,
  view: AreaQuery,
  signal?: AbortSignal,
): Promise<Answer> {
  const vintage = await deps.vintages.find(vintageId);
  if (!vintage) return refusal("unknownVintage");
  const resolution = viewResolution(view);
  // The cells, and so the answer, follow from the box and the resolution alone.
  const key = `area/${vintage.id}/${resolution}/${view.west},${view.south},${view.east},${view.north}`;
  const kept = deps.areas.get(key);
  if (kept) return answer(kept, "cached");

  const make = () => {
    const started = performance.now();
    const cells = cellsForBounds(view, resolution);
    const ids = cells.map((cell) => BigInt(`0x${cell}`));
    return timed(
      () => ispHomesIn(deps.db, vintage.schema, ids),
      (rows) => {
        const body: AreaIspsAnswer = rows.map((row) => ({
          id: row.ispId,
          homes: row.homes,
        }));
        deps.areas.set(key, body);
        return body;
      },
      started,
    );
  };
  try {
    const built = await buildOnce(deps.builds, key, make, signal);
    return {
      ...answer(built.value, built.shared ? "shared" : "built"),
      timing: built.timing,
    };
  } catch (error) {
    if (error instanceof Refused) return refusedAnswer(error);
    throw error;
  }
}
