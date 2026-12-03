import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { idRows, queryRows, schemaId } from "../rows.ts";

export type Isp = {
  /** The FCC's provider id. */
  ispId: number;
  name: string;
  slug: string;
  homes: number;
  /** The groups it offers, as core's group mask. */
  groupMask: number;
  /** Offers satellite only, reported nearly everywhere. */
  isSatellite: boolean;
};

/** Every ISP in a vintage, the most homes first. */
export async function listIsps(db: Db, schema: string): Promise<Isp[]> {
  const s = schemaId(schema);
  const rows = await queryRows<{
    isp_id: number;
    name: string;
    slug: string;
    homes: string | number;
    group_mask: number;
    is_satellite: boolean;
  }>(
    db,
    sql`
      SELECT isp_id, name, slug, homes, group_mask, is_satellite
      FROM ${s}.isps
      ORDER BY homes DESC, isp_id
    `,
  );
  return rows.map((row) => ({
    ispId: Number(row.isp_id),
    name: row.name,
    slug: row.slug,
    homes: Number(row.homes),
    groupMask: Number(row.group_mask),
    isSatellite: row.is_satellite,
  }));
}

/** The brand a provider reports most for one technology, which an offer over it shows. */
export type IspBrand = { ispId: number; tech: number; name: string };

/** Every provider's brand for each technology it offers. */
export async function listIspBrands(
  db: Db,
  schema: string,
): Promise<IspBrand[]> {
  const s = schemaId(schema);
  const rows = await queryRows<{ isp_id: number; tech: number; name: string }>(
    db,
    sql`SELECT isp_id, tech, name FROM ${s}.isp_brands`,
  );
  return rows.map((row) => ({
    ispId: Number(row.isp_id),
    tech: Number(row.tech),
    name: row.name,
  }));
}

/** One ground ISP's homes across a set of cells. */
export type IspHomes = { ispId: number; homes: number };

/**
 * Each ground ISP's homes across these cells, the most first: who serves
 * the map's view. Satellite providers have no rows of their own in
 * coverage, so they're never among them.
 */
export async function ispHomesIn(
  db: Db,
  schema: string,
  cells: readonly (bigint | string)[],
  limit = 20,
): Promise<IspHomes[]> {
  if (cells.length === 0) return [];
  const s = schemaId(schema);
  const rows = await queryRows<{ isp_id: number; homes: number }>(
    db,
    sql`
      SELECT v.isp_id, sum(v.homes)::integer AS homes
      FROM ${idRows(cells)} AS t(h3)
      JOIN ${s}.coverage AS v ON v.h3 = t.h3
      WHERE v.isp_id <> 0
      GROUP BY v.isp_id
      ORDER BY homes DESC, v.isp_id
      LIMIT ${limit}
    `,
  );
  return rows.map((row) => ({
    ispId: Number(row.isp_id),
    homes: Number(row.homes),
  }));
}
