import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pickRelease } from "./download.ts";
import {
  createFcc,
  credentialsFrom,
  releasesFrom,
  revisionKey,
  stateFilesFrom,
} from "./fcc.ts";

const credentials = { username: "someone@example.com", hashValue: "token" };

/** A clock and a sleep that only move when the code under test waits. */
function fakeTime() {
  let clock = 0;
  const waits: number[] = [];
  return {
    waits,
    now: () => clock,
    sleep: async (ms: number) => {
      waits.push(ms);
      clock += ms;
    },
  };
}

test("credentials come from .env, and are required", () => {
  assert.deepEqual(
    credentialsFrom({ FCC_USERNAME: " a@b.c ", FCC_HASH_VALUE: "x" }),
    { username: "a@b.c", hashValue: "x" },
  );
  assert.throws(() => credentialsFrom({ FCC_USERNAME: "a@b.c" }), /FCC_/);
});

test("releases are availability days, the newest first", () => {
  const data = [
    { data_type: "availability", as_of_date: "2025-06-30" },
    { data_type: "challenge", as_of_date: "2026-06-30" },
    { data_type: "availability", as_of_date: "2025-12-31T00:00:00" },
    { data_type: "availability", as_of_date: "nonsense" },
  ];
  assert.deepEqual(releasesFrom(data), ["2025-12-31", "2025-06-30"]);
  assert.deepEqual(releasesFrom(null), []);
});

test("a release is picked by day or month, or the newest", () => {
  const releases = ["2025-12-31", "2025-06-30"];
  assert.equal(pickRelease(releases), "2025-12-31");
  assert.equal(pickRelease(releases, "2025-06"), "2025-06-30");
  assert.equal(pickRelease(releases, "2025-12-31"), "2025-12-31");
  assert.throws(() => pickRelease(releases, "2024-12"), /no release/);
  assert.throws(() => pickRelease([]), /no releases/);
});

test("revisions compare by the day they were published", () => {
  assert.equal(revisionKey("03feb2026"), "20260203");
  assert.ok(revisionKey("15dec2025") < revisionKey("03feb2026"));
});

test("only each state's newest CSV of a technology is kept", () => {
  const row = (file_id: number, file_name: string, file_type = "csv") => ({
    file_id,
    file_name,
    file_type,
  });
  const files = stateFilesFrom([
    row(1, "bdc_37_Cable_fixed_broadband_D25_15dec2025"),
    row(2, "bdc_37_Cable_fixed_broadband_D25_03feb2026"),
    row(3, "bdc_37_Copper_fixed_broadband_D25_03feb2026.zip"),
    row(4, "bdc_37_Copper_fixed_broadband_D25_03feb2026", "gis"),
    row(5, "../../etc/passwd"),
    row(Number.NaN, "bdc_44_Cable_fixed_broadband_D25_03feb2026"),
  ]);
  assert.deepEqual(files, [
    {
      id: 2,
      name: "bdc_37_Cable_fixed_broadband_D25_03feb2026.zip",
      fips: "37",
    },
    {
      id: 3,
      name: "bdc_37_Copper_fixed_broadband_D25_03feb2026.zip",
      fips: "37",
    },
  ]);
});

test("requests wait their turn and ask again when the FCC is busy", async () => {
  const time = fakeTime();
  const statuses = [429, 200, 200];
  const asked: Array<Record<string, string>> = [];
  const fetch = async (_url: string | URL | Request, init?: RequestInit) => {
    asked.push(init?.headers as Record<string, string>);
    const status = statuses.shift() ?? 200;
    return new Response(JSON.stringify({ data: [] }), { status });
  };
  const fcc = createFcc(credentials, {
    ...time,
    fetch: fetch as typeof globalThis.fetch,
  });
  await fcc.releases();
  await fcc.releases();
  assert.equal(asked.length, 3);
  assert.equal(asked[0]?.hash_value, "token");
  // A busy answer backs off 15 seconds, long past the spacing; the next
  // request then waits out the six and a half seconds after the retry.
  assert.deepEqual(time.waits, [15_000, 6_500]);
});

test("a refused account stops at once, without its credentials", async () => {
  const fetch = async () => new Response("no", { status: 401 });
  const fcc = createFcc(credentials, {
    ...fakeTime(),
    fetch: fetch as typeof globalThis.fetch,
  });
  await assert.rejects(fcc.releases(), (error: Error) => {
    assert.match(error.message, /refused the account/);
    assert.doesNotMatch(error.message, /token/);
    return true;
  });
});

test("a download is kept only when it's a whole zip", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fcc-"));
  try {
    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    const bodies = [zip, Buffer.from("<html>busy</html>")];
    const fetch = async () => new Response(bodies.shift() ?? null);
    const fcc = createFcc(credentials, {
      ...fakeTime(),
      fetch: fetch as typeof globalThis.fetch,
    });
    const file = {
      id: 1,
      name: "bdc_44_Cable_fixed_broadband_D25_03feb2026.zip",
      fips: "44",
    };
    const saved = await fcc.download(file, dir);
    assert.deepEqual(await readFile(saved), zip);
    await assert.rejects(
      fcc.download(
        { ...file, name: "bdc_44_Copper_fixed_broadband_D25_03feb2026.zip" },
        dir,
      ),
      /isn't a zip/,
    );
    assert.deepEqual(await readdir(dir), [file.name]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
