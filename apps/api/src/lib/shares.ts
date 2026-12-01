import {
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
} from "@isp-map/core";
import {
  type CellShare,
  cellShares,
  cellSharesAnyOf,
  type Db,
} from "@isp-map/db";

/**
 * Each cell's homes and those that match the filter: over every provider
 * together when it names no ISP, over one ISP, or over several, where a
 * home any of them reaches counts once.
 */
export function filterShares(
  db: Db,
  schema: string,
  cells: readonly bigint[],
  ispIds: readonly number[],
  filter: Filter,
): Promise<CellShare[]> {
  const query = {
    cells,
    mask: filterMask(filter),
    minDown: filterMinDown(filter),
    minUp: filterMinUp(filter),
  };
  return ispIds.length > 1
    ? cellSharesAnyOf(db, schema, { ...query, ispIds })
    : cellShares(db, schema, { ...query, ispId: ispIds[0] ?? 0 });
}
