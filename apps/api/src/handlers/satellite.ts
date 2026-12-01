import { STATES } from "@isp-map/core";
import { satelliteOffers } from "@isp-map/db";
import type { SatelliteAnswer, SatelliteParams } from "@isp-map/validation";
import { type Answer, FOREVER, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { satelliteOf } from "../lib/satellite.ts";

/**
 * What each satellite provider reports across a state, the widest first,
 * for a hexagon's panel: satellite is reported by state, and the site
 * learns a hexagon's state from the map. A vintage never changes, so the
 * answer is kept for good.
 */
export async function satellite(
  deps: Deps,
  params: SatelliteParams,
): Promise<Answer> {
  const vintage = await deps.vintages.find(params.vintage);
  if (!vintage) return refusal("unknownVintage");
  if (!STATES.some((state) => state.usps === params.state)) {
    return refusal("notFound");
  }
  const [rows, name] = await Promise.all([
    satelliteOffers(deps.db, vintage.schema, params.state),
    deps.vintages.namer(vintage.schema),
  ]);
  const body: SatelliteAnswer = satelliteOf(rows, name);
  return { code: 200, body, maxAge: FOREVER };
}
