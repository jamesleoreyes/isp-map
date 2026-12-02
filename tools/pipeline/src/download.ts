import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { createFcc, credentialsFrom, type Fcc, type FccFile } from "./fcc.ts";
import { downloadsDir } from "./paths.ts";
import type { State } from "./states.ts";

/** A release of the FCC's availability data, its files listed once, to fetch state by state. */
export type Release = {
  /** The day it is as of, like 2025-12-31. */
  asOf: string;
  /** Where its zips go: a folder of its own, so two releases never mix in a build. */
  dir: string;
  files: FccFile[];
  fcc: Fcc;
};

/**
 * The release asked for, as a day (2025-12-31) or a month (2025-12), if
 * the FCC has it; with nothing asked, its newest.
 */
export function pickRelease(releases: string[], asked?: string): string {
  const [newest] = releases;
  if (!newest) {
    throw new Error("The FCC lists no releases of availability data.");
  }
  if (!asked) return newest;
  const found = releases.find((day) => day.startsWith(asked.trim()));
  if (!found) {
    throw new Error(
      `The FCC has no release as of ${asked}. It has ${releases.join(", ")}.`,
    );
  }
  return found;
}

/** The FCC's releases, the newest first. */
export async function listReleases(): Promise<string[]> {
  return createFcc(credentialsFrom()).releases();
}

/** Lists a release's files and makes its folder. */
export async function openRelease(asked?: string): Promise<Release> {
  const fcc = createFcc(credentialsFrom());
  const asOf = pickRelease(await fcc.releases(), asked);
  const files = await fcc.stateFiles(asOf);
  const dir = path.join(downloadsDir(), asOf);
  await mkdir(dir, { recursive: true });
  console.log(`The ${asOf} release: ${files.length} state files.`);
  return { asOf, dir, files, fcc };
}

/**
 * Fetches a state's files that aren't in the release's folder yet, so a
 * run cut short picks up where it stopped. Returns how many files the
 * release has for the state; none means it has nothing there.
 */
export async function fetchState(
  release: Release,
  state: State,
): Promise<number> {
  const wanted = release.files.filter((file) => file.fips === state.fips);
  const have = new Set(await readdir(release.dir));
  for (const file of wanted) {
    if (have.has(file.name)) continue;
    console.log(`  fetching ${file.name}`);
    await release.fcc.download(file, release.dir);
  }
  return wanted.length;
}
