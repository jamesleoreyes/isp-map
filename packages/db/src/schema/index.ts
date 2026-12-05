import { sql } from "drizzle-orm";
import {
  customType,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * A vintage's life: loading while the pipeline writes it, loaded once it is
 * whole, active while the API serves it, retired once another took over.
 */
export const vintageStatus = pgEnum("vintage_status", [
  "loading",
  "loaded",
  "active",
  "retired",
]);

/** Every FCC release loaded here, each in a schema of its own. */
export const vintages = pgTable(
  "vintages",
  {
    /** The data's as-of month, like 2025-06 for June 30, 2025. */
    id: text().primaryKey(),
    /** Where its tables are, like bdc_2025_06. */
    schemaName: text().notNull().unique(),
    /** The day the FCC's data is as of. */
    asOf: date().notNull(),
    status: vintageStatus().notNull().default("loading"),
    /** The FCC files it was built from, so a newer revision shows. */
    filesFingerprint: text().notNull(),
    /** Row counts and sizes, written by the load. */
    stats: jsonb().$type<Record<string, unknown>>(),
    loadedAt: timestamp({ withTimezone: true }),
    activatedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    // At most one vintage is live at a time.
    uniqueIndex("vintages_one_active")
      .on(table.status)
      .where(sql`${table.status} = 'active'`),
  ],
);

/** Published together with its chunks, independently of the immutable vintage schema. */
export const providerSnapshots = pgTable(
  "provider_snapshots",
  {
    id: serial().primaryKey(),
    vintageId: text()
      .notNull()
      .references(() => vintages.id),
    fingerprint: text().notNull(),
    version: integer().notNull(),
    sha256: text().notNull(),
    rawBytes: integer().notNull(),
    compressedBytes: integer().notNull(),
  },
  (table) => [
    uniqueIndex("provider_snapshot_identity").on(
      table.vintageId,
      table.fingerprint,
      table.version,
    ),
  ],
);

const bytes = customType<{ data: Buffer }>({ dataType: () => "bytea" });
export const providerSnapshotChunks = pgTable(
  "provider_snapshot_chunks",
  {
    snapshotId: integer()
      .notNull()
      .references(() => providerSnapshots.id, { onDelete: "cascade" }),
    part: integer().notNull(),
    payload: bytes().notNull(),
  },
  (table) => [primaryKey({ columns: [table.snapshotId, table.part] })],
);
