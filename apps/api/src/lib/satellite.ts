import { groupOfTech } from "@isp-map/core";
import type { SatelliteOffer } from "@isp-map/db";
import type { Namer } from "./vintages.ts";

/** A state's satellite offers as the answers list them, each provider named by its brand for the technology. */
export function satelliteOf(rows: readonly SatelliteOffer[], name: Namer) {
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
