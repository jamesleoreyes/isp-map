import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { FINEST_RESOLUTION, RESOLUTIONS } from "@isp-map/core";
import {
  type Duck,
  queryRows,
  querySqlFile,
  type Row,
  runSqlFile,
  sqlString,
} from "../duck.ts";
import { FRAGMENTS } from "../fragments.ts";
import { buildDir, nationalBuildDir } from "../paths.ts";
import { PARTIALS } from "./state.ts";

export const OUTPUTS = [
  "cells",
  "coverage",
  "block_offers",
  "satellite_offers",
  "isps",
  "isp_brands",
  "cell_mixes",
  "mixes",
] as const;

export type NationalStats = {
  seconds: number;
  byResolution: Row[];
  tables: Record<string, { rows: number; bytes: number }>;
  topIsps: Row[];
  multiBrandProviders: Row[];
};

/** The UNION ALL arms that roll resolution 8 up to each coarser one. */
function rollups(select: (res: number) => string): string {
  return RESOLUTIONS.filter((res) => res < FINEST_RESOLUTION)
    .sort((a, b) => b - a)
    .map((res) => `UNION ALL ${select(res)}`)
    .join("\n");
}

const CELLS_ROLLUPS = rollups(
  (res) =>
    `SELECT h3_cell_to_parent(h3, ${res})::BIGINT AS h3, sum(homes)::INTEGER AS homes FROM cells_8 GROUP BY ALL`,
);

const COVERAGE_ROLLUPS = rollups(
  (res) =>
    `SELECT h3_cell_to_parent(h3, ${res})::BIGINT AS h3, isp_id, profile, sum(homes)::INTEGER AS homes FROM coverage_8 GROUP BY ALL`,
);

const CELL_MIXES_ROLLUPS = rollups(
  (res) =>
    `SELECT h3_cell_to_parent(h3, ${res})::BIGINT AS h3, mix_id, sum(homes)::INTEGER AS homes FROM cell_mixes_8 GROUP BY ALL`,
);

/** Stops the build if two different mixes hashed alike, which would merge their homes. */
async function checkMixKeys(duck: Duck): Promise<void> {
  const [row] = await queryRows(
    duck,
    "SELECT count(*) AS n FROM mix_keys WHERE variants > 1",
  );
  if (Number(row?.n ?? 0) > 0) {
    throw new Error(`${row?.n} mix keys stand for more than one mix.`);
  }
}

async function tableSizes(
  duck: Duck,
  out: string,
): Promise<NationalStats["tables"]> {
  const tables: NationalStats["tables"] = {};
  for (const name of OUTPUTS) {
    const file = path.join(out, `${name}.parquet`);
    const [row] = await queryRows(duck, `SELECT count(*) AS n FROM ${name}`);
    tables[name] = { rows: Number(row?.n ?? 0), bytes: (await stat(file)).size };
  }
  return tables;
}

/** Adds every built state together into the tables the API loads, and measures them. */
export async function buildNational(
  duck: Duck,
  build: string,
): Promise<NationalStats> {
  const states = path.join(buildDir(build), "states", "*");
  const out = nationalBuildDir(build);
  await mkdir(out, { recursive: true });
  const globs = Object.fromEntries(
    PARTIALS.map((name) => [
      `${name}_glob`,
      sqlString(path.join(states, `${name}.parquet`)),
    ]),
  );
  const outputs = Object.fromEntries(
    OUTPUTS.map((name) => [`out_${name}`, sqlString(path.join(out, `${name}.parquet`))]),
  );

  const started = performance.now();
  await runSqlFile(duck, "national.sql", {
    ...FRAGMENTS,
    ...globs,
    ...outputs,
    cells_rollups: CELLS_ROLLUPS,
    coverage_rollups: COVERAGE_ROLLUPS,
    cell_mixes_rollups: CELL_MIXES_ROLLUPS,
  });
  await checkMixKeys(duck);
  const seconds = Math.round((performance.now() - started) / 100) / 10;

  const stats: NationalStats = {
    seconds,
    byResolution: await querySqlFile(duck, "national-stats.sql", FRAGMENTS),
    tables: await tableSizes(duck, out),
    topIsps: await queryRows(
      duck,
      "SELECT isp_id, reported_name, homes, group_mask, is_satellite FROM isps ORDER BY homes DESC, isp_id LIMIT 40",
    ),
    multiBrandProviders: await queryRows(
      duck,
      `SELECT isp_id, string_agg(tech || ': ' || reported_name, ' | ' ORDER BY tech) AS brands_by_tech
       FROM isp_brands GROUP BY ALL HAVING count(DISTINCT reported_name) > 1
       ORDER BY max(homes) DESC LIMIT 20`,
    ),
  };
  await writeFile(path.join(out, "stats.json"), JSON.stringify(stats, null, 2));
  return stats;
}
