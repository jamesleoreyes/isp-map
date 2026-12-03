import { type SQL, sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { checkedSchema } from "./vintage/tables.ts";

/**
 * The rows of a raw query. node-postgres and PGlite both answer with
 * `{ rows }`, so this reads either.
 */
export async function queryRows<T>(db: Db, query: SQL): Promise<T[]> {
  const result = (await db.execute(query)) as unknown as { rows?: T[] };
  return result.rows ?? [];
}

/** A vintage's schema as an identifier for a query, checked first. */
export function schemaId(schema: string): SQL {
  return sql`${sql.identifier(checkedSchema(schema))}`;
}

/** Runs statements one at a time, such as the vintage template's. */
export async function execStatements(
  db: Db,
  statements: readonly string[],
): Promise<void> {
  for (const statement of statements) await db.execute(sql.raw(statement));
}

/** A list of 64-bit ids as one Postgres array literal, for `= ANY(...::bigint[])`. */
export function bigintArray(values: readonly (bigint | string)[]): string {
  return `{${values.map(String).join(",")}}`;
}

/**
 * A list of 64-bit ids as rows to join on, each once: `FROM ${idRows(cells)} AS t(h3)`.
 * Joined to a table's key, each id is one index lookup however long the
 * list. `h3 = ANY(array)` lets the planner read the whole table instead,
 * which it does for a long list of fine cells.
 */
export function idRows(values: readonly (bigint | string)[]): SQL {
  const distinct = [...new Set(values.map((id) => BigInt(id)))];
  return sql`unnest(${bigintArray(distinct)}::bigint[])`;
}

/** A list of 32-bit ids as one Postgres array literal, for `= ANY(...::integer[])`. */
export function integerArray(values: readonly number[]): string {
  return `{${values.map((value) => Math.trunc(value)).join(",")}}`;
}
