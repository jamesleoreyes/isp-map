import { parseArgs } from "node:util";
import { runBuild } from "./build/run.ts";
import { runActivate, runLoad } from "./load.ts";
import { printReport } from "./report.ts";
import { parseStates } from "./states.ts";

const USAGE = `Usage: pnpm pipeline <command> [options]

Commands
  build     Turn the FCC's availability zips into the tables the API loads
            --states RI,NC   which states, by USPS code, or "all"
            --zips <dir>     read zips from here (never deleted) instead of data/downloads
            --name <name>    the build's folder under data/builds (default: dev)
            --keep           keep each state's Parquet, and the pipeline's own zips
  report    Print a build's sizes and checks
            --name <name>    which build (default: dev)
  load      Load a build into its vintage's own schema in DATABASE_URL
            --name <name>    which build (default: dev)
  activate  Make a loaded vintage the one the API serves
            --vintage <id>   like 2025-06
`;

async function main(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    options: {
      states: { type: "string" },
      zips: { type: "string" },
      name: { type: "string", default: "dev" },
      keep: { type: "boolean", default: false },
      vintage: { type: "string" },
    },
  });
  const name = values.name ?? "dev";
  if (command === "build") {
    if (!values.states)
      throw new Error("build needs --states, like --states RI,NC");
    await runBuild({
      states: parseStates(values.states),
      zips: values.zips,
      name,
      keep: values.keep ?? false,
    });
    return;
  }
  if (command === "report") {
    await printReport(name);
    return;
  }
  if (command === "load") {
    await runLoad(name);
    return;
  }
  if (command === "activate") {
    if (!values.vintage)
      throw new Error("activate needs --vintage, like 2025-06");
    await runActivate(values.vintage);
    return;
  }
  console.log(USAGE);
  if (command && command !== "help") process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
