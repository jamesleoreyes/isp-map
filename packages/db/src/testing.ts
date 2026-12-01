// A real Postgres that lives in memory, for tests. It runs the same
// migrations and the same vintage template as the real database.

import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { Db } from "./client.ts";
import { migrationsFolder } from "./migrations.ts";
import { activateVintage, startVintage } from "./repositories/vintages.ts";
import * as schema from "./schema/index.ts";
import {
  createVintageSql,
  finishVintageSql,
  vintageSchema,
} from "./vintage/tables.ts";

export async function createTestDb(): Promise<{
  db: Db;
  close: () => Promise<void>;
}> {
  const client = new PGlite();
  const db = drizzle({ client, schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder });
  return { db, close: () => client.close() };
}

/** Rows to put in a test vintage, as SQL value lists, like "(1, 2)". */
export type VintageRows = Partial<
  Record<
    | "cells"
    | "coverage"
    | "block_offers"
    | "satellite_offers"
    | "isps"
    | "isp_brands"
    | "cell_mixes"
    | "mixes",
    string[]
  >
>;

/** Makes a vintage with these rows, live unless told otherwise. */
export async function createTestVintage(
  db: Db,
  id: string,
  rows: VintageRows = {},
  { activate = true } = {},
): Promise<string> {
  const schemaName = vintageSchema(id);
  for (const statement of createVintageSql(schemaName)) {
    await db.execute(sql.raw(statement));
  }
  for (const [table, values] of Object.entries(rows)) {
    if (values.length === 0) continue;
    await db.execute(
      sql.raw(`INSERT INTO ${schemaName}.${table} VALUES ${values.join(", ")}`),
    );
  }
  for (const statement of finishVintageSql(schemaName)) {
    await db.execute(sql.raw(statement));
  }
  await startVintage(db, {
    id,
    schemaName,
    asOf: `${id}-${id.endsWith("-12") ? "31" : "30"}`,
    filesFingerprint: "test",
  });
  await db.execute(sql`UPDATE vintages SET status = 'loaded' WHERE id = ${id}`);
  if (activate) await activateVintage(db, id);
  return schemaName;
}
