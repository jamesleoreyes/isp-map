import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const PIPELINE_ROOT = path.resolve(here, "..");
export const SQL_DIR = path.join(PIPELINE_ROOT, "sql");

/** Where the FCC's files and every build live. Git leaves it out. */
export function dataDir(): string {
  return process.env.PIPELINE_DATA_DIR || path.join(PIPELINE_ROOT, "data");
}

/** Zips the pipeline downloaded itself, which it may delete once built. */
export function downloadsDir(): string {
  return path.join(dataDir(), "downloads");
}

/** A state's scratch space while it is built: unzipped CSVs and their Parquet. */
export function workDir(state: string): string {
  return path.join(dataDir(), "work", state);
}

export function buildDir(name: string): string {
  return path.join(dataDir(), "builds", name);
}

export function stateBuildDir(build: string, state: string): string {
  return path.join(buildDir(build), "states", state);
}

export function nationalBuildDir(build: string): string {
  return path.join(buildDir(build), "national");
}

export function duckTempDir(): string {
  return path.join(dataDir(), "tmp");
}
