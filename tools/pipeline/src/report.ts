import { readFile } from "node:fs/promises";
import path from "node:path";
import { groupsOfMask, providerName, slugify } from "@isp-map/core";
import type { NationalStats } from "./build/national.ts";
import type { StateStats } from "./build/state.ts";
import { buildDir, nationalBuildDir, stateBuildDir } from "./paths.ts";

/** About how many locations the FCC counts nationally (116.4M in version 7). */
const NATIONAL_LOCATIONS = 116_000_000;

/** Rough bytes a row takes in Postgres, heap and primary key together. */
const PG_BYTES_PER_ROW: Record<string, number> = {
  cells: 70,
  coverage: 100,
  block_offers: 120,
  satellite_offers: 120,
  isps: 200,
  isp_brands: 120,
  cell_mixes: 80,
  mixes: 80,
};

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

function pct(part: unknown, whole: unknown): string {
  const p = Number(part);
  const w = Number(whole);
  return w > 0 ? `${((100 * p) / w).toFixed(2)}%` : "–";
}

function millions(n: number): string {
  return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
}

function stateRows(states: StateStats[]) {
  return states.map(({ state, counts: c, seconds }) => ({
    state,
    locations: c.locations,
    offers: c.offer_rows,
    cells: c.cells,
    units: c.units,
    profiles: c.profiles,
    "≥100/20": pct(c.homes_100_20, c.locations),
    "≥1G/100": pct(c.homes_1000_100, c.locations),
    fiber: pct(c.homes_fiber, c.locations),
    "inexact locs": pct(c.inexact_locations, c.locations),
    "untwinned slow offers": c.untwinned_high_latency,
    "overcount 100/20": pct(c.overcount_100_20, c.locations),
    "overcount 1G/100": pct(c.overcount_1000_100, c.locations),
    "split locs": c.split_locations,
    seconds: seconds.parquet + seconds.tables + seconds.partials,
  }));
}

function latencyRows(states: StateStats[]) {
  const byTech = new Map<number, { offers: number; high: number }>();
  for (const s of states) {
    for (const row of s.latency) {
      const tech = Number(row.tech);
      const entry = byTech.get(tech) ?? { offers: 0, high: 0 };
      entry.offers += Number(row.offers);
      entry.high += Number(row.high_latency);
      byTech.set(tech, entry);
    }
  }
  return [...byTech].map(([tech, { offers, high }]) => ({
    tech,
    offers,
    "not low latency": high,
    share: pct(high, offers),
  }));
}

function sizeRows(national: NationalStats, factor: number) {
  return Object.entries(national.tables).map(([table, { rows, bytes }]) => {
    const perRow = PG_BYTES_PER_ROW[table] ?? 100;
    return {
      table,
      rows,
      "parquet MB": (bytes / 1e6).toFixed(1),
      "national rows (est.)": millions(rows * factor),
      "postgres GB (est.)": ((rows * factor * perRow) / 1e9).toFixed(2),
    };
  });
}

/** Prints what a build measured: per state, per resolution, and scaled to the whole country. */
export async function printReport(build: string): Promise<void> {
  const meta = await readJson<{ states: string[] }>(
    path.join(buildDir(build), "build.json"),
  );
  const states = await Promise.all(
    meta.states.map((s) =>
      readJson<StateStats>(path.join(stateBuildDir(build, s), "stats.json")),
    ),
  );
  const national = await readJson<NationalStats>(
    path.join(nationalBuildDir(build), "stats.json"),
  );
  const locations = states.reduce((n, s) => n + Number(s.counts.locations), 0);
  const factor = NATIONAL_LOCATIONS / locations;

  console.log(`\nBuild "${build}": ${meta.states.join(", ")}\n`);
  console.table(stateRows(states));
  console.log("\nOffers that say they are not low latency, by technology");
  console.table(latencyRows(states));
  console.log("\nRows per resolution");
  console.table(national.byResolution);
  console.log(
    `\nTables, scaled ×${factor.toFixed(1)} to ~${millions(NATIONAL_LOCATIONS)} locations`,
  );
  const sizes = sizeRows(national, factor);
  console.table(sizes);
  const total = sizes.reduce((n, r) => n + Number(r["postgres GB (est.)"]), 0);
  console.log(`  Postgres, all tables: ~${total.toFixed(1)} GB per vintage\n`);
  console.log("Largest ISPs");
  console.table(ispRows(national));
  console.log(
    "\nProviders that report a different brand for some technologies",
  );
  console.table(national.multiBrandProviders);
}

function ispRows(national: NationalStats) {
  return national.topIsps.map((row) => {
    const name = providerName(Number(row.isp_id), String(row.reported_name));
    return {
      id: row.isp_id,
      name,
      slug: slugify(name),
      reported: row.reported_name,
      homes: row.homes,
      groups: groupsOfMask(Number(row.group_mask)).join(","),
      satellite: row.is_satellite,
    };
  });
}
