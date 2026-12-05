import {
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  SNAPSHOT_RESOLUTIONS,
} from "@isp-map/core";
import type { CellShare } from "@isp-map/db";
import type { Deps } from "../context.ts";
import type { Timing } from "./builds.ts";
import { filterShares } from "./shares.ts";
import type { Servable } from "./vintages.ts";

export async function tileShares(
  deps: Deps,
  vintage: Servable,
  cells: string[],
  resolution: number,
  ispIds: number[],
  filter: Filter,
) {
  const timing: Pick<
    Timing,
    "dbMs" | "snapshotMs" | "snapshotWaitMs" | "fallback"
  > = { dbMs: 0 };
  if (
    deps.snapshots &&
    ispIds.length > 1 &&
    SNAPSHOT_RESOLUTIONS.some((r) => r === resolution)
  ) {
    const start = performance.now();
    const result = await deps.snapshots.lookup(
      vintage,
      {
        resolution,
        ids: [...ispIds].sort((a, b) => a - b),
        mask: filterMask(filter),
        minDown: filterMinDown(filter),
        minUp: filterMinUp(filter),
      },
      deps.vintages.active,
    );
    timing.snapshotWaitMs = performance.now() - start;
    if ("cells" in result) {
      timing.snapshotMs = result.ms;
      const shares: CellShare[] = [];
      for (const cell of cells) {
        const row = result.cells.get(cell);
        if (row) shares.push(row);
      }
      return { shares, timing };
    }
    timing.fallback = result.fallback;
  }
  const start = performance.now();
  const shares = await filterShares(
    deps.db,
    vintage.schema,
    cells.map((cell) => BigInt(`0x${cell}`)),
    ispIds,
    filter,
  );
  timing.dbMs = performance.now() - start;
  return { shares, timing };
}
