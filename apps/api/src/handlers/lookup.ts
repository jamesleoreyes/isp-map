import { groupOfTech, stateOfGeoid } from "@isp-map/core";
import {
  type BlockOffer,
  blockOffers,
  cellProfiles,
  type SatelliteOffer,
  satelliteOffers,
} from "@isp-map/db";
import type { LookupAnswer, LookupBody } from "@isp-map/validation";
import { cellToParent, latLngToCell } from "h3-js";
import { type Answer, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import { cellIsps, summarizeCell } from "../lib/cell-summary.ts";
import { placeUnit, unitOffers } from "../lib/place-offers.ts";
import type { Namer } from "../lib/vintages.ts";
import { listCellIsps } from "./cell.ts";

/**
 * The block at the point, or null when the Census places it in none or
 * can't answer. A failure is logged by name only: never the point.
 */
async function findBlock(
  deps: Deps,
  point: LookupBody,
): Promise<{ block: string | null; failed: boolean }> {
  try {
    return { block: await deps.findBlock(point), failed: false };
  } catch (error) {
    deps.log({
      event: "census_failed",
      name: error instanceof Error ? error.name : "unknown",
    });
    return { block: null, failed: true };
  }
}

function satelliteOf(rows: readonly SatelliteOffer[], name: Namer) {
  return rows.map((row) => ({
    isp: name(row.ispId, row.tech),
    tech: row.tech,
    group: groupOfTech(row.tech),
    maxDown: row.maxDown ?? 0,
    maxUp: row.maxUp ?? 0,
    lowLatency: row.lowLatency ?? false,
    share: row.share,
  }));
}

/** The place's homes and ground offers, and the providers in its cell that report nothing for them. */
function placeOf(
  rows: readonly BlockOffer[],
  h3: string,
  profiles: Awaited<ReturnType<typeof cellProfiles>>,
  name: Namer,
) {
  const unit = placeUnit(rows, h3);
  const summaries = summarizeCell(profiles, null);
  const { homes, offers } = unit
    ? unitOffers(unit.rows)
    : { homes: summaries.get(0)?.homes ?? 0, offers: [] };
  const reported = new Set(offers.map((offer) => offer.ispId));
  for (const summary of cellIsps(summaries)) {
    if (reported.has(summary.ispId)) summaries.delete(summary.ispId);
  }
  return {
    kind: unit?.kind ?? ("cell" as const),
    homes,
    offers: offers.map(({ ispId, ...offer }) => ({
      isp: name(ispId, offer.tech),
      group: groupOfTech(offer.tech),
      ...offer,
    })),
    nearby: listCellIsps(summaries, name, false),
  };
}

/**
 * What each provider reports at a point. The FCC puts a location in the
 * resolution-8 parent of its resolution-9 cell, so the point is placed the
 * same way, and the Census places it in a 2020 block. The finest unit with
 * homes answers: the block's part in the cell, the whole block, or the
 * cell alone. Nothing about the point is logged or kept.
 */
export async function lookup(
  deps: Deps,
  vintageId: string,
  point: LookupBody,
): Promise<Answer> {
  const vintage = await deps.vintages.find(vintageId);
  if (!vintage) return refusal("unknownVintage");
  const h3 = cellToParent(latLngToCell(point.lat, point.lng, 9), 8);
  const [found, profiles, name] = await Promise.all([
    findBlock(deps, point),
    cellProfiles(deps.db, vintage.schema, h3),
    deps.vintages.namer(vintage.schema),
  ]);
  const { block } = found;
  const state = (block && stateOfGeoid(block)?.usps) || point.state || null;
  const [rows, satellite] = await Promise.all([
    block ? blockOffers(deps.db, vintage.schema, block) : [],
    state ? satelliteOffers(deps.db, vintage.schema, state) : [],
  ]);
  const { kind, homes, offers, nearby } = placeOf(rows, h3, profiles, name);
  const body: LookupAnswer = {
    place: { kind, homes, block, h3, state },
    offers,
    nearby,
    satellite: satelliteOf(satellite, name),
  };
  return { code: 200, body, outcome: found.failed ? "censusFailed" : kind };
}
