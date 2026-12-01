import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import pg from "pg";

import * as schema from "./schema/index.ts";

/**
 * A database handle. The type is the part Postgres and the in-memory database
 * the tests use have in common, so code written against it runs on both.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Opens a small pool of connections.
 *
 * Neon closes idle connections when the database goes to sleep. The pool
 * reports that as an error on a connection nobody is using; without a
 * listener Node would stop the process, so there is always one. The next
 * query opens a fresh connection.
 */
export function connect(
  url: string,
  onIdleError: (error: Error) => void = () => {},
): { db: Db; close: () => Promise<void> } {
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", onIdleError);

  const db = drizzle({ client: pool, schema, casing: "snake_case" });
  return { db, close: () => pool.end() };
}
