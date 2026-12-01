import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/** The SQL migrations drizzle-kit writes, for `public` only. */
export const migrationsFolder = fileURLToPath(
  new URL("../drizzle", import.meta.url),
);

/** Brings `public` up to date. Takes a direct connection, not Neon's pooled one. */
export async function runMigrations(url: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await migrate(drizzle({ client }), { migrationsFolder });
  } finally {
    await client.end();
  }
}
