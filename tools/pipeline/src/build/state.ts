import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  type Duck,
  queryRows,
  querySqlFile,
  type Row,
  runSqlFile,
  sqlString,
} from "../duck.ts";
import { FRAGMENTS } from "../fragments.ts";
import { stateBuildDir, workDir } from "../paths.ts";
import type { State } from "../states.ts";
import { findZips, unzipCsvs, type ZipFile } from "../zips.ts";

export type StateOptions = {
  build: string;
  zipsDir: string;
  /** Whether the zips are the pipeline's own downloads, which it may delete. */
  ownZips: boolean;
  keep: boolean;
};

export type StateStats = {
  state: string;
  files: string[];
  seconds: { parquet: number; tables: number; partials: number };
  counts: Row;
  latency: Row[];
  partialRows: Record<string, number>;
};

export const PARTIALS = [
  "cells",
  "coverage",
  "block_offers",
  "satellite_offers",
  "brands",
  "isps",
  "cell_mixes",
  "mixes",
] as const;

function seconds(since: number): number {
  return Math.round((performance.now() - since) / 100) / 10;
}

/** Unzips one archive at a time into typed Parquet, deleting each CSV as soon as it is read. */
async function zipsToParquet(
  duck: Duck,
  zips: ZipFile[],
  work: string,
  options: StateOptions,
): Promise<void> {
  for (const zip of zips) {
    const csvs = await unzipCsvs(zip.path, path.join(work, "unzipped"));
    for (const csv of csvs) {
      const parquet = path.join(work, `${path.basename(csv, ".csv")}.parquet`);
      await runSqlFile(duck, "csv-to-parquet.sql", {
        csv: sqlString(csv),
        parquet: sqlString(parquet),
      });
      await rm(csv);
    }
    if (options.ownZips && !options.keep) await rm(zip.path);
  }
  await rm(path.join(work, "unzipped"), { recursive: true, force: true });
}

async function countPartials(
  duck: Duck,
  out: string,
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const name of PARTIALS) {
    const file = sqlString(path.join(out, `${name}.parquet`));
    const [row] = await queryRows(
      duck,
      `SELECT count(*) AS n FROM read_parquet(${file})`,
    );
    counts[name] = Number(row?.n ?? 0);
  }
  return counts;
}

/** Builds one state's partials and measures it, then clears its scratch space. */
export async function buildState(
  duck: Duck,
  state: State,
  options: StateOptions,
): Promise<StateStats> {
  const zips = await findZips(options.zipsDir, state.fips);
  if (zips.length === 0) {
    throw new Error(`No zips for ${state.usps} in ${options.zipsDir}`);
  }
  const work = workDir(state.usps);
  const out = stateBuildDir(options.build, state.usps);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  await mkdir(out, { recursive: true });

  let started = performance.now();
  await zipsToParquet(duck, zips, work, options);
  const parquet = seconds(started);

  started = performance.now();
  await runSqlFile(duck, "state-tables.sql", {
    ...FRAGMENTS,
    parquet_glob: sqlString(path.join(work, "*.parquet")),
  });
  const tables = seconds(started);

  started = performance.now();
  const files = Object.fromEntries(
    PARTIALS.map((name) => [name, sqlString(path.join(out, `${name}.parquet`))]),
  );
  await runSqlFile(duck, "state-partials.sql", {
    ...FRAGMENTS,
    ...files,
    state: sqlString(state.usps),
  });
  const partials = seconds(started);

  const [counts = {}] = await querySqlFile(duck, "state-stats.sql", FRAGMENTS);
  const latency = await querySqlFile(duck, "state-latency.sql", FRAGMENTS);
  const stats: StateStats = {
    state: state.usps,
    files: zips.map((zip) => zip.name),
    seconds: { parquet, tables, partials },
    counts,
    latency,
    partialRows: await countPartials(duck, out),
  };
  await writeFile(path.join(out, "stats.json"), JSON.stringify(stats, null, 2));
  for (const table of [
    "offers",
    "locations",
    "isp_locations",
    "location_mixes",
  ]) {
    await duck.connection.run(`DROP TABLE IF EXISTS ${table}`);
  }
  if (!options.keep) await rm(work, { recursive: true, force: true });
  return stats;
}
