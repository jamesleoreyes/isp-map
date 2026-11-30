import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { openDuck } from "../duck.ts";
import {
  buildDir,
  downloadsDir,
  duckTempDir,
  stateBuildDir,
} from "../paths.ts";
import type { State } from "../states.ts";
import { buildNational } from "./national.ts";
import { buildState, type StateStats } from "./state.ts";

export type BuildOptions = {
  states: State[];
  /** Read zips from here instead of the pipeline's own downloads. They are never deleted. */
  zips?: string;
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
 * Builds each state in turn, then adds every state built so far into the
 * national tables. A state already built is built again, so a build can
 * grow a few states at a time.
 */
export async function runBuild(options: BuildOptions): Promise<void> {
  const zipsDir = options.zips ?? downloadsDir();
  await mkdir(duckTempDir(), { recursive: true });
  const duck = await openDuck(duckTempDir());
  try {
    for (const state of options.states) {
      console.log(`Building ${state.name}…`);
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
