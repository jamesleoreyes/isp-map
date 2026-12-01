import { defineConfig } from "drizzle-kit";

// The database scripts read the same settings file as the API. Generating a
// migration needs no database, so a missing file or address is fine there.
try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: the address comes from the environment, or is not needed.
}

// Migrations cover `public` only. Each vintage's tables come from the
// template in src/vintage/tables.ts, loaded by the pipeline.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  schemaFilter: ["public"],
  dbCredentials: {
    // Changing tables needs a direct connection, not Neon's pooled one.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
