import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { idRows, integerArray, queryRows, schemaId } from "../rows.ts";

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

type ShareRow = { h3: string; homes: number; matched: number; best: number };

function toShares(rows: readonly ShareRow[]): CellShare[] {
  return rows.map((row) => ({
    h3: row.h3,
    homes: Number(row.homes),
    matched: Number(row.matched),
    best: Number(row.best),
  }));
}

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
  const rows = await queryRows<ShareRow>(
    db,
    sql`
      SELECT
        to_hex(c.h3) AS h3,
        c.homes,
        coalesce(sum(v.homes) FILTER (
          WHERE ${s}.bb_match(v.profile, ${query.mask}, ${query.minDown}, ${query.minUp})
        ), 0)::integer AS matched,
        coalesce(max(${s}.bb_best(v.profile, ${query.mask}, ${query.minUp})), 0)::integer AS best
      FROM ${idRows(query.cells)} AS t(h3)
      JOIN ${s}.cells AS c ON c.h3 = t.h3
      LEFT JOIN ${s}.coverage AS v ON v.h3 = c.h3 AND v.isp_id = ${query.ispId}
      GROUP BY c.h3, c.homes
    `,
  );
  return toShares(rows);
}

export type AnyOfQuery = Omit<ShareQuery, "ispId"> & {
  /** Several ISPs' ids: a home counts once if any of them meets the filter. */
  ispIds: readonly number[];
};

/**
 * cellShares for several ISPs at once. The cell's mixes say which ISPs
 * reach which of its homes, each with its own profile, so a home two of
 * them reach is counted once and the sum stays exact. The best tier is the
 * best any of them reaches in the cell.
 */
export async function cellSharesAnyOf(
  db: Db,
  schema: string,
  query: AnyOfQuery,
): Promise<CellShare[]> {
  if (query.cells.length === 0 || query.ispIds.length === 0) return [];
  const s = schemaId(schema);
  const isps = sql`${integerArray(query.ispIds)}::integer[]`;
  const rows = await queryRows<ShareRow>(
    db,
    sql`
      WITH asked AS MATERIALIZED (
        SELECT h3 FROM ${idRows(query.cells)} AS t(h3)
      ),
      hits AS (
        SELECT cm.h3, cm.mix_id, max(cm.homes) AS homes
        FROM asked AS a
        JOIN ${s}.cell_mixes AS cm ON cm.h3 = a.h3
        JOIN ${s}.mixes AS m ON m.mix_id = cm.mix_id
        WHERE m.isp_id = ANY(${isps})
          AND ${s}.bb_match(m.profile, ${query.mask}, ${query.minDown}, ${query.minUp})
        GROUP BY cm.h3, cm.mix_id
      ),
      matched AS (SELECT h3, sum(homes) AS homes FROM hits GROUP BY h3),
      best AS (
        SELECT v.h3, max(${s}.bb_best(v.profile, ${query.mask}, ${query.minUp})) AS best
        FROM asked AS a
        JOIN ${s}.coverage AS v ON v.h3 = a.h3
        WHERE v.isp_id = ANY(${isps})
        GROUP BY v.h3
      )
      SELECT
        to_hex(c.h3) AS h3,
        c.homes,
        coalesce(m.homes, 0)::integer AS matched,
        coalesce(b.best, 0)::integer AS best
      FROM asked AS a
      JOIN ${s}.cells AS c ON c.h3 = a.h3
      LEFT JOIN matched AS m ON m.h3 = c.h3
      LEFT JOIN best AS b ON b.h3 = c.h3
    `,
  );
  return toShares(rows);
}
