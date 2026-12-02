import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fetchState, openRelease, type Release } from "../download.ts";
import { type Duck, openDuck } from "../duck.ts";
import { buildDir, duckTempDir, stateBuildDir } from "../paths.ts";
import type { State } from "../states.ts";
import { releasesOf } from "../vintage.ts";
import { findZips } from "../zips.ts";
import { buildNational } from "./national.ts";
import { buildState, type StateStats } from "./state.ts";

export type BuildOptions = {
  states: State[];
  /** Read zips from here instead of the pipeline's own downloads. They are never deleted. */
  zips?: string;
  /** Without zips, the FCC release to fetch, like 2025-12; its newest if not given. */
  release?: string;
  /** The build's folder under data/builds. */
  name: string;
  /** Keep each state's Parquet and the pipeline's own zips after building. */
  keep: boolean;
};

async function builtStates(build: string): Promise<StateStats[]> {
  const dir = path.join(buildDir(build), "states");
  const names = await readdir(dir).catch(() => [] as string[]);
  const stats: StateStats[] = [];
  for (const name of names.sort()) {
    const file = path.join(stateBuildDir(build, name), "stats.json");
    const text = await readFile(file, "utf8").catch(() => null);
    if (text) stats.push(JSON.parse(text) as StateStats);
  }
  return stats;
}

/**
 * Stops before a state is built when its zips and the build's other states
 * aren't all from one release. `load` holds a build to one, so a mix would
 * be found only after the national step, and the state would already have
 * replaced its build from the build's own release.
 */
export async function checkRelease(
  build: string,
  state: State,
  zipsDir: string,
): Promise<void> {
  const zips = await findZips(zipsDir, state.fips);
  const others = (await builtStates(build)).filter(
    (built) => built.state !== state.usps,
  );
  const releases = releasesOf([
    ...others.flatMap((built) => built.files),
    ...zips.map((zip) => zip.name),
  ]);
  if (releases.length > 1) {
    throw new Error(
      `Building ${state.usps} would mix the releases ${releases.join(", ")} ` +
        `in the build "${build}". Build each under its own --name.`,
    );
  }
}

/**
 * Builds each state in turn. Without a folder of zips, each state's files
 * are fetched from the FCC just before it's built, and deleted once read,
 * so the whole country never sits on disk at once. A release with no
 * files for a state skips it, and one the build's other states aren't
 * from stops it.
 */
async function buildStates(duck: Duck, options: BuildOptions): Promise<void> {
  const release: Release | null = options.zips
    ? null
    : await openRelease(options.release);
  for (const state of options.states) {
    console.log(`Building ${state.name}…`);
    if (release && (await fetchState(release, state)) === 0) {
      console.log(`  the ${release.asOf} release has no files for it`);
      continue;
    }
    const zipsDir = options.zips ?? release?.dir ?? "";
    await checkRelease(options.name, state, zipsDir);
    const stats = await buildState(duck, state, {
      build: options.name,
      zipsDir,
      ownZips: options.zips === undefined,
      keep: options.keep,
    });
    const { parquet, tables, partials } = stats.seconds;
    console.log(
      `  ${stats.counts.locations} locations, ${stats.counts.offer_rows} offers ` +
        `(${parquet}s to Parquet, ${tables}s tables, ${partials}s partials)`,
    );
  }
}

/**
 * Builds the states, then adds every state built so far into the national
 * tables. A state already built is built again, so a build can grow a few
 * states at a time.
 */
export async function runBuild(options: BuildOptions): Promise<void> {
  await mkdir(duckTempDir(), { recursive: true });
  const duck = await openDuck(duckTempDir());
  try {
    await buildStates(duck, options);
    console.log("Adding the states together…");
    const national = await buildNational(duck, options.name);
    const states = await builtStates(options.name);
    await writeFile(
      path.join(buildDir(options.name), "build.json"),
      JSON.stringify(
        {
          builtAt: new Date().toISOString(),
          states: states.map((s) => s.state),
          files: states.flatMap((s) => s.files),
        },
        null,
        2,
      ),
    );
    console.log(`  done in ${national.seconds}s. Run \`pnpm pipeline report\`.`);
  } finally {
    duck.close();
  }
}
