import {
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  RESOLUTIONS,
} from "@isp-map/core";
import { cellProfiles } from "@isp-map/db";
import type { CellAnswer, CellParams } from "@isp-map/validation";
import { cellToBoundary, getResolution, isValidCell } from "h3-js";
import { type Answer, FOREVER, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";
import {
  type CellSummary,
  cellIsps,
  summarizeCell,
} from "../lib/cell-summary.ts";
import { filterShares } from "../lib/shares.ts";
import { filterIspIds, type Namer } from "../lib/vintages.ts";

/** A cell's providers as an answer lists them: the most matching homes first. */
export function listCellIsps(
  summaries: Map<number, CellSummary>,
  name: Namer,
  withMatches: boolean,
): CellAnswer["isps"] {
  return cellIsps(summaries)
    .sort((a, b) => b.matched - a.matched || b.homes - a.homes)
    .map((summary) => ({
      isp: name(summary.ispId),
      homes: summary.homes,
      ...(withMatches ? { matched: summary.matched } : {}),
      offers: summary.offers,
    }));
}

/**
 * A cell of the map, for its panel: its homes, those that match the filter
 * (from the filter's ISPs, as the tile shows), and every ground provider in
 * it. A vintage never changes, so the answer is kept for good.
 */
export async function cell(
  deps: Deps,
  params: CellParams,
  filter: Filter,
): Promise<Answer> {
  const vintage = await deps.vintages.find(params.vintage);
  if (!vintage) return refusal("unknownVintage");
  const resolution = isValidCell(params.h3) ? getResolution(params.h3) : -1;
  if (!(RESOLUTIONS as readonly number[]).includes(resolution)) {
    return refusal("notFound");
  }
  const ispIds = await filterIspIds(deps.vintages, vintage.schema, filter);
  if (ispIds === null) return refusal("unknownIsp");

  // Several ISPs can share a home, so their homes come from the cell's mixes.
  const [rows, name, anyOf] = await Promise.all([
    cellProfiles(deps.db, vintage.schema, params.h3),
    deps.vintages.namer(vintage.schema),
    ispIds.length > 1
      ? filterShares(
          deps.db,
          vintage.schema,
          [BigInt(`0x${params.h3}`)],
          ispIds,
          filter,
        )
      : null,
  ]);
  const summaries = summarizeCell(rows, {
    mask: filterMask(filter),
    minDown: filterMinDown(filter),
    minUp: filterMinUp(filter),
  });
  const body: CellAnswer = {
    cell: {
      h3: params.h3,
      resolution,
      homes: summaries.get(0)?.homes ?? 0,
      matched: anyOf
        ? (anyOf[0]?.matched ?? 0)
        : (summaries.get(ispIds[0] ?? 0)?.matched ?? 0),
      boundary: cellToBoundary(params.h3, true) as [number, number][],
    },
    isps: listCellIsps(summaries, name, true),
  };
  return { code: 200, body, maxAge: FOREVER };
}
