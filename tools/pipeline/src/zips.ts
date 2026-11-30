import { execFile } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/** One of the FCC's availability zips: a state's offers for one technology. */
export type ZipFile = {
  path: string;
  name: string;
  fips: string;
  technology: string;
  /** The data's as-of period, like J25 (June 2025) or D25 (December 2025). */
  asOf: string;
  /** The day this revision of the file was published, like 03feb2026. */
  revision: string;
};

const ZIP_NAME =
  /^bdc_(\d{2})_([A-Za-z]+)_fixed_broadband_([A-Z]\d{2})_(\d{2}[a-z]{3}\d{4})\.zip$/;

export function parseZipName(name: string): Omit<ZipFile, "path"> | null {
  const match = ZIP_NAME.exec(name);
  if (!match) return null;
  const [, fips = "", technology = "", asOf = "", revision = ""] = match;
  return { name, fips, technology, asOf, revision };
}

/** A state's zips in a folder, by name. */
export async function findZips(dir: string, fips: string): Promise<ZipFile[]> {
  const names = await readdir(dir).catch(() => [] as string[]);
  return names
    .map((name) => {
      const parsed = parseZipName(name);
      return parsed ? { ...parsed, path: path.join(dir, name) } : null;
    })
    .filter((zip): zip is ZipFile => zip !== null && zip.fips === fips)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Unzips one archive into a new, empty folder and returns the CSVs in it.
 * The FCC's files are data: nothing in the folder is ever run.
 */
export async function unzipCsvs(zip: string, into: string): Promise<string[]> {
  await rm(into, { recursive: true, force: true });
  await mkdir(into, { recursive: true });
  await run("unzip", ["-o", "-qq", zip, "-d", into], {
    maxBuffer: 1024 * 1024,
  });
  const names = await readdir(into);
  return names
    .filter((name) => name.toLowerCase().endsWith(".csv"))
    .map((name) => path.join(into, name));
}
