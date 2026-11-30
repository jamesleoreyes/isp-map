// `pnpm db:migrate`: brings the database in .env up to date.

import { runMigrations } from "./migrations.ts";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL (see .env.example) before migrating.");
  process.exit(1);
}

await runMigrations(url);
console.log("Database is up to date.");
