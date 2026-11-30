import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { bigintArray, queryRows, schemaId } from "../rows.ts";

/** One cell of a tile: its homes, how many of them match the filter, and the best tier there. */
export type CellShare = {
  /** The H3 cell, in hex as h3-js writes it. */
  h3: string;
  homes: number;
  matched: number;
  /** The best download tier any matching slot reaches in the cell, or 0. */
  best: number;
};

export type ShareQuery = {
  /** H3 cells as decimal 64-bit ids, all at one resolution. */
  cells: readonly (bigint | string)[];
  /** One ISP's id, or 0 for every provider together. */
  ispId: number;
  /** The profile slots that count (core's filterMask). */
  mask: number;
  minDown: number;
  minUp: number;
};

/**
 * Homes and matching homes for each of these cells that has homes. One
 * query: the cell's profile counts for the ISP, summed where they match.
 * A cell with no homes has no row, so it isn't drawn.
 */
export async function cellShares(
  db: Db,
  schema: string,
  query: ShareQuery,
): Promise<CellShare[]> {
  if (query.cells.length === 0) return [];
  const s = schemaId(schema);
  const rows = await queryRows<{
    h3: string;
    homes: number;
    matched: number;
    best: number;
  }>(
    db,
    sql`
      SELECT
        to_hex(c.h3) AS h3,
        c.homes,
        coalesce(sum(v.homes) FILTER (
          WHERE ${s}.bb_match(v.profile, ${query.mask}, ${query.minDown}, ${query.minUp})
        ), 0)::integer AS matched,
        coalesce(max(${s}.bb_best(v.profile, ${query.mask}, ${query.minUp})), 0)::integer AS best
      FROM ${s}.cells AS c
      LEFT JOIN ${s}.coverage AS v ON v.h3 = c.h3 AND v.isp_id = ${query.ispId}
      WHERE c.h3 = ANY(${bigintArray(query.cells)}::bigint[])
      GROUP BY c.h3, c.homes
    `,
  );
  return rows.map((row) => ({
    h3: row.h3,
    homes: Number(row.homes),
    matched: Number(row.matched),
    best: Number(row.best),
  }));
}
