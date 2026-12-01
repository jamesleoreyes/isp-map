import { readFile } from "node:fs/promises";
import path from "node:path";
import { providerName, slugify } from "@isp-map/core";
import {
  activateVintage,
  connect,
  createVintageSql,
  type Db,
  dropVintageSql,
  execStatements,
  findVintage,
  finishVintage,
  finishVintageSql,
  type IspValues,
  insertIspBrands,
  insertIsps,
  runMigrations,
  startVintage,
  vintageSchema,
  vintageSizes,
} from "@isp-map/db";
import { type Duck, openDuck, queryRows, sqlString } from "./duck.ts";
import { buildDir, duckTempDir, nationalBuildDir } from "./paths.ts";
import { vintageOfFiles } from "./vintage.ts";

/** The big tables, copied straight from Parquet, with speeds narrowed to the database's real. */
const BULK: Record<string, string> = {
  cells: "h3, homes",
  coverage: "h3, isp_id, profile, homes",
  block_offers:
    "block_geoid, h3, isp_id, tech, max_down::FLOAT, max_up::FLOAT, low_latency, homes",
  satellite_offers:
    "state, isp_id, tech, max_down::FLOAT, max_up::FLOAT, low_latency, homes, share::FLOAT",
  cell_mixes: "h3, mix_id, homes",
  mixes: "mix_id, isp_id, profile",
};

/** The direct address, not Neon's pooled one: the load runs long statements. */
function databaseUrl(): string {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL (see .env.example) to load.");
  return url;
}

/** Names and slugs, each slug unique: a repeat takes its provider id. */
function namedIsps(rows: Record<string, unknown>[]): IspValues[] {
  const isps = rows.map((row) => {
    const ispId = Number(row.isp_id);
    const name = providerName(ispId, String(row.reported_name));
    return {
      ispId,
      name,
      slug: slugify(name) || `isp-${ispId}`,
      reportedName: String(row.reported_name),
      homes: Number(row.homes),
      groupMask: Number(row.group_mask),
      isSatellite: Boolean(row.is_satellite),
    };
  });
  const seen = new Map<string, number>();
  for (const isp of isps) seen.set(isp.slug, (seen.get(isp.slug) ?? 0) + 1);
  return isps.map((isp) =>
    (seen.get(isp.slug) ?? 0) > 1
      ? { ...isp, slug: `${isp.slug}-${isp.ispId}` }
      : isp,
  );
}

async function copyTables(
  duck: Duck,
  url: string,
  schema: string,
  from: string,
) {
  await duck.connection.run("INSTALL postgres");
  await duck.connection.run("LOAD postgres");
  await duck.connection.run(`ATTACH ${sqlString(url)} AS pg (TYPE postgres)`);
  for (const [table, columns] of Object.entries(BULK)) {
    const started = performance.now();
    const file = sqlString(path.join(from, `${table}.parquet`));
    await duck.connection.run(
      `INSERT INTO pg.${schema}.${table} SELECT ${columns} FROM read_parquet(${file})`,
    );
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`  ${table} in ${seconds}s`);
  }
  await duck.connection.run("DETACH pg");
}

async function writeNames(duck: Duck, db: Db, schema: string, from: string) {
  const isps = await queryRows(
    duck,
    `SELECT * FROM read_parquet(${sqlString(path.join(from, "isps.parquet"))})`,
  );
  await insertIsps(db, schema, namedIsps(isps));
  const brands = await queryRows(
    duck,
    `SELECT * FROM read_parquet(${sqlString(path.join(from, "isp_brands.parquet"))})`,
  );
  await insertIspBrands(
    db,
    schema,
    brands.map((row) => ({
      ispId: Number(row.isp_id),
      tech: Number(row.tech),
      name: providerName(Number(row.isp_id), String(row.reported_name)),
      reportedName: String(row.reported_name),
      homes: Number(row.homes),
    })),
  );
}

/**
 * Loads a build into its vintage's own schema: makes the tables, copies the
 * rows in, then adds keys and statistics. A live vintage is never loaded
 * over; one that isn't live is started over.
 */
export async function runLoad(build: string): Promise<void> {
  const meta = JSON.parse(
    await readFile(path.join(buildDir(build), "build.json"), "utf8"),
  ) as { states: string[]; files: string[] };
  const vintage = vintageOfFiles(meta.files);
  const schema = vintageSchema(vintage.id);
  const url = databaseUrl();
  await runMigrations(url);
  const { db, close } = connect(url);
  const duck = await openDuck(duckTempDir(), { h3: false });
  try {
    const existing = await findVintage(db, vintage.id);
    if (existing?.status === "active") {
      throw new Error(`Vintage ${vintage.id} is live and never changes.`);
    }
    console.log(
      `Loading ${vintage.id} (${meta.states.join(", ")}) into ${schema}…`,
    );
    await execStatements(db, [
      dropVintageSql(schema),
      ...createVintageSql(schema),
    ]);
    await startVintage(db, {
      id: vintage.id,
      schemaName: schema,
      asOf: vintage.asOf,
      filesFingerprint: vintage.fingerprint,
    });
    const from = nationalBuildDir(build);
    await copyTables(duck, url, schema, from);
    await writeNames(duck, db, schema, from);
    const started = performance.now();
    await execStatements(db, finishVintageSql(schema));
    console.log(
      `  keys and statistics in ${((performance.now() - started) / 1000).toFixed(1)}s`,
    );
    const sizes = await vintageSizes(db, schema);
    await finishVintage(db, vintage.id, { states: meta.states, sizes });
    console.table(sizes.map((s) => ({ ...s, MB: (s.bytes / 1e6).toFixed(1) })));
    console.log(
      `Loaded. Make it live with \`pnpm pipeline activate --vintage ${vintage.id}\`.`,
    );
  } finally {
    duck.close();
    await close();
  }
}

export async function runActivate(id: string): Promise<void> {
  const { db, close } = connect(databaseUrl());
  try {
    await activateVintage(db, id);
    console.log(`Vintage ${id} is live.`);
  } finally {
    await close();
  }
}
