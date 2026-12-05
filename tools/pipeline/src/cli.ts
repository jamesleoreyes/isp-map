import { parseArgs } from "node:util";
import { runBuild } from "./build/run.ts";
import { fetchState, listReleases, openRelease } from "./download.ts";
import { runActivate, runLoad, runSnapshot } from "./load.ts";
import { printReport } from "./report.ts";
import { parseStates } from "./states.ts";

const USAGE = `Usage: pnpm pipeline <command> [options]

Commands
  releases  List the FCC's releases of availability data, the newest first
  download  Fetch states' zips from the FCC into data/downloads/<release>
            --states RI,NC   which states, by USPS code, or "all"
            --release <day>  like 2025-12 or 2025-12-31 (default: the newest)
  build     Turn the FCC's availability zips into the tables the API loads
            --states RI,NC   which states, by USPS code, or "all"
            --zips <dir>     read zips from here (never deleted) instead of
                             fetching each state's from the FCC just before it's built
            --release <day>  without --zips, which release (default: the newest)
            --name <name>    the build's folder under data/builds (default: dev)
            --keep           keep each state's Parquet, and the pipeline's own zips
  report    Print a build's sizes and checks
            --name <name>    which build (default: dev)
  load      Load a build into its vintage's own schema in DATABASE_URL
            --name <name>    which build (default: dev)
  snapshot  Publish a coarse provider snapshot from an already loaded build
            --name <name>    the matching saved build
  activate  Make a loaded vintage the one the API serves
            --vintage <id>   like 2025-06
`;

const OPTIONS = {
  states: { type: "string" },
  zips: { type: "string" },
  release: { type: "string" },
  name: { type: "string", default: "dev" },
  keep: { type: "boolean", default: false },
  vintage: { type: "string" },
} as const;

type Values = ReturnType<
  typeof parseArgs<{ options: typeof OPTIONS }>
>["values"];

/** The states an option names, or a stop that says how to name them. */
function statesOf(values: Values, command: string) {
  if (!values.states) {
    throw new Error(`${command} needs --states, like --states RI,NC`);
  }
  return parseStates(values.states);
}

async function download(values: Values): Promise<void> {
  const states = statesOf(values, "download");
  const release = await openRelease(values.release);
  for (const state of states) {
    const count = await fetchState(release, state);
    console.log(`${state.usps}: ${count} files in ${release.dir}`);
  }
}

/** Each command, by the word that runs it. */
const COMMANDS: Record<string, (values: Values) => Promise<void>> = {
  releases: async () => {
    for (const day of await listReleases()) console.log(day);
  },
  download,
  build: (values) =>
    runBuild({
      states: statesOf(values, "build"),
      zips: values.zips,
      release: values.release,
      name: values.name ?? "dev",
      keep: values.keep ?? false,
    }),
  report: (values) => printReport(values.name ?? "dev"),
  load: (values) => runLoad(values.name ?? "dev"),
  snapshot: (values) => runSnapshot(values.name ?? "dev"),
  activate: (values) => {
    if (!values.vintage) {
      throw new Error("activate needs --vintage, like 2025-06");
    }
    return runActivate(values.vintage);
  },
};

async function main(argv: string[]): Promise<void> {
  const [command = "", ...rest] = argv;
  const { values } = parseArgs({ args: rest, options: OPTIONS });
  const run = COMMANDS[command];
  if (run) return run(values);
  console.log(USAGE);
  if (command && command !== "help") process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
