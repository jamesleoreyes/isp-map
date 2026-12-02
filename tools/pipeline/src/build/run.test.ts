import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { stateBuildDir } from "../paths.ts";
import { checkRelease } from "./run.ts";

const NC = { usps: "NC", fips: "37", name: "North Carolina" };
const RI = { usps: "RI", fips: "44", name: "Rhode Island" };

let data = "";
let zips = "";

/** A folder of empty zips by name: the check reads names alone. */
async function zipsNamed(...names: string[]): Promise<string> {
  await rm(zips, { recursive: true, force: true });
  await mkdir(zips, { recursive: true });
  await Promise.all(names.map((name) => writeFile(path.join(zips, name), "")));
  return zips;
}

before(async () => {
  data = await mkdtemp(path.join(os.tmpdir(), "pipeline-"));
  zips = path.join(data, "zips");
  process.env.PIPELINE_DATA_DIR = data;
  // The build "dev" already holds North Carolina, from June 2025.
  const nc = stateBuildDir("dev", "NC");
  await mkdir(nc, { recursive: true });
  await writeFile(
    path.join(nc, "stats.json"),
    JSON.stringify({
      state: "NC",
      files: ["bdc_37_Cable_fixed_broadband_J25_03feb2026.zip"],
    }),
  );
});

after(async () => {
  await rm(data, { recursive: true, force: true });
});

test("a state of the build's own release may join it", async () => {
  const dir = await zipsNamed("bdc_44_Cable_fixed_broadband_J25_17mar2026.zip");
  await checkRelease("dev", RI, dir);
});

test("a state of another release stops the build before it's built", async () => {
  const dir = await zipsNamed("bdc_44_Cable_fixed_broadband_D25_10jun2026.zip");
  await assert.rejects(
    checkRelease("dev", RI, dir),
    /Building RI would mix the releases D25, J25 in the build "dev"/,
  );
  // Under a name of its own, it starts a build of that release.
  await checkRelease("december", RI, dir);
});

test("a state whose own zips are from two releases stops it", async () => {
  const dir = await zipsNamed(
    "bdc_44_Cable_fixed_broadband_J25_17mar2026.zip",
    "bdc_44_Copper_fixed_broadband_D25_10jun2026.zip",
  );
  await assert.rejects(checkRelease("december", RI, dir), /D25, J25/);
});

test("a state built again doesn't count its own earlier build", async () => {
  const dir = await zipsNamed("bdc_37_Cable_fixed_broadband_D25_10jun2026.zip");
  await checkRelease("dev", NC, dir);
});
