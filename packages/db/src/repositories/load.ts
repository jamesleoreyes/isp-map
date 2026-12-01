import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { queryRows, schemaId } from "../rows.ts";
import { VINTAGE_TABLES } from "../vintage/tables.ts";

/** What the pipeline's load writes besides the big tables, which it copies in bulk. */

export type IspValues = {
  ispId: number;
  name: string;
  slug: string;
  reportedName: string;
  homes: number;
  groupMask: number;
  isSatellite: boolean;
};

export type IspBrandValues = {
  ispId: number;
  tech: number;
  name: string;
  reportedName: string;
  homes: number;
};

const BATCH = 500;

function batches<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += BATCH) {
    out.push(rows.slice(i, i + BATCH));
  }
  return out;
}

/** The ISPs, with the names and slugs the load chose. Names are providers' own text, so they go in as parameters. */
export async function insertIsps(
  db: Db,
  schema: string,
  isps: readonly IspValues[],
): Promise<void> {
  const s = schemaId(schema);
  for (const batch of batches(isps)) {
    const values = batch.map(
      (isp) =>
        sql`(${isp.ispId}, ${isp.name}, ${isp.slug}, ${isp.reportedName}, ${isp.homes}, ${isp.groupMask}, ${isp.isSatellite})`,
    );
    await db.execute(
      sql`INSERT INTO ${s}.isps (isp_id, name, slug, reported_name, homes, group_mask, is_satellite)
          VALUES ${sql.join(values, sql`, `)}`,
    );
  }
}

export async function insertIspBrands(
  db: Db,
  schema: string,
  brands: readonly IspBrandValues[],
): Promise<void> {
  const s = schemaId(schema);
  for (const batch of batches(brands)) {
    const values = batch.map(
      (brand) =>
        sql`(${brand.ispId}, ${brand.tech}, ${brand.name}, ${brand.reportedName}, ${brand.homes})`,
    );
    await db.execute(
      sql`INSERT INTO ${s}.isp_brands (isp_id, tech, name, reported_name, homes)
          VALUES ${sql.join(values, sql`, `)}`,
    );
  }
}

export type TableSize = { table: string; rows: number; bytes: number };

/** Each table's rows and its size on disk with its indexes. */
export async function vintageSizes(
  db: Db,
  schema: string,
): Promise<TableSize[]> {
  const sizes: TableSize[] = [];
  for (const table of VINTAGE_TABLES) {
    const qualified = `${schema}.${table}`;
    const [row] = await queryRows<{ rows: string; bytes: string }>(
      db,
      sql`SELECT
            (SELECT count(*) FROM ${schemaId(schema)}.${sql.identifier(table)}) AS rows,
            pg_total_relation_size(${qualified}::regclass) AS bytes`,
    );
    sizes.push({
      table,
      rows: Number(row?.rows ?? 0),
      bytes: Number(row?.bytes ?? 0),
    });
  }
  return sizes;
}
