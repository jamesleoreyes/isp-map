import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { findZips, revisionKey } from "./zips.ts";

test("revisions compare by the day they were published", () => {
  assert.equal(revisionKey("03feb2026"), "20260203");
  assert.ok(revisionKey("15dec2025") < revisionKey("03feb2026"));
});

test("a state's zips are the newest revision of each technology", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "zips-"));
  const names = [
    "bdc_44_Cable_fixed_broadband_J25_15dec2025.zip",
    "bdc_44_Cable_fixed_broadband_J25_17mar2026.zip",
    "bdc_44_Cable_fixed_broadband_J25_03feb2026.zip",
    "bdc_44_FibertothePremises_fixed_broadband_J25_03feb2026.zip",
    // Another release's zip is still found, for the build to refuse.
    "bdc_44_Cable_fixed_broadband_D25_10jun2026.zip",
    "bdc_45_Cable_fixed_broadband_J25_17mar2026.zip",
    "notes.txt",
  ];
  try {
    await Promise.all(names.map((name) => writeFile(path.join(dir, name), "")));
    const zips = await findZips(dir, "44");
    assert.deepEqual(
      zips.map((zip) => zip.name),
      [
        "bdc_44_Cable_fixed_broadband_D25_10jun2026.zip",
        "bdc_44_Cable_fixed_broadband_J25_17mar2026.zip",
        "bdc_44_FibertothePremises_fixed_broadband_J25_03feb2026.zip",
      ],
    );
    assert.equal(zips[1]?.path, path.join(dir, names[1] ?? ""));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a folder that isn't there has no zips", async () => {
  assert.deepEqual(
    await findZips(path.join(os.tmpdir(), "no-such-zips"), "44"),
    [],
  );
});
