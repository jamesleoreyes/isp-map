import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { pickRelease } from "./download.ts";
import {
  createFcc,
  credentialsFrom,
  releasesFrom,
  stateFilesFrom,
} from "./fcc.ts";

const credentials = { username: "someone@example.com", hashValue: "token" };

/**
 * A zip of one file, stored as it is, as the FCC's are but uncompressed:
 * the file's header and bytes, the directory that lists it, and the
 * record that ends a zip, with a comment if one is given.
 */
function zipOf(name: string, text: string, comment = ""): Buffer {
  const file = Buffer.from(name);
  const data = Buffer.from(text);
  const crc = crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(file.length, 26);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(20, 4);
  entry.writeUInt16LE(20, 6);
  entry.writeUInt32LE(crc, 16);
  entry.writeUInt32LE(data.length, 20);
  entry.writeUInt32LE(data.length, 24);
  entry.writeUInt16LE(file.length, 28);
  const directory = Buffer.concat([entry, file]);
  const note = Buffer.from(comment);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(header.length + file.length + data.length, 16);
  end.writeUInt16LE(note.length, 20);
  return Buffer.concat([header, file, data, directory, end, note]);
}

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
  let asked = 0;
  const fetch = async () => {
    asked += 1;
    return new Response("no", { status: 401 });
  };
  const fcc = createFcc(credentials, {
    ...fakeTime(),
    fetch: fetch as typeof globalThis.fetch,
  });
  await assert.rejects(fcc.releases(), (error: Error) => {
    assert.match(error.message, /refused the account/);
    assert.doesNotMatch(error.message, /token/);
    return true;
  });
  // A download is never written when the account is refused.
  const nowhere = path.join(os.tmpdir(), "fcc-never-written");
  await assert.rejects(
    fcc.download(riFile(0, "Cable"), nowhere),
    /refused the account/,
  );
  assert.equal(asked, 2);
});

/** One of Rhode Island's files, by its id and technology. */
function riFile(id: number, technology: string) {
  return {
    id,
    name: `bdc_44_${technology}_fixed_broadband_D25_03feb2026.zip`,
    fips: "44",
  };
}

/** The file id a download asks for, from the end of its address. */
function idOf(url: string | URL | Request): number {
  return Number(String(url).split("/").pop());
}

test("a download is kept only when it's a whole zip", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fcc-"));
  try {
    const zip = zipOf("bdc_44_cable.csv", "location_id,provider_id\n1,2\n");
    const commented = zipOf("bdc_44_fiber.csv", "location_id\n3\n", "FCC");
    // Each file's id picks its answer, the same on every try.
    const bodies = [
      zip,
      commented,
      zip.subarray(0, zip.length - 10),
      Buffer.from("<html>busy</html>"),
    ];
    const asked: number[] = [];
    const fetch = async (url: string | URL | Request) => {
      asked.push(idOf(url));
      return new Response(bodies[idOf(url)]);
    };
    const fcc = createFcc(credentials, {
      ...fakeTime(),
      fetch: fetch as typeof globalThis.fetch,
    });
    const cable = riFile(0, "Cable");
    const fiber = riFile(1, "FibertothePremises");
    assert.deepEqual(await readFile(await fcc.download(cable, dir)), zip);
    await fcc.download(fiber, dir);
    for (const bad of [
      riFile(2, "Copper"),
      riFile(3, "LicensedFixedWireless"),
    ]) {
      await assert.rejects(fcc.download(bad, dir), /isn't a whole zip/);
    }
    // A file cut short, or not a zip at all, is asked for five times.
    assert.deepEqual(asked, [0, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
    assert.deepEqual((await readdir(dir)).sort(), [cable.name, fiber.name]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a download cut off partway is asked for again", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fcc-"));
  try {
    const zip = zipOf("bdc_44_cable.csv", "location_id\n1\n");
    let asked = 0;
    const fetch = async () => {
      asked += 1;
      if (asked > 1) return new Response(zip);
      // The first answer's body breaks off after its first bytes.
      let pulls = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulls += 1;
          if (pulls === 1) controller.enqueue(zip.subarray(0, 20));
          else controller.error(new TypeError("terminated"));
        },
      });
      return new Response(body);
    };
    const time = fakeTime();
    const fcc = createFcc(credentials, {
      ...time,
      fetch: fetch as typeof globalThis.fetch,
    });
    const cable = riFile(0, "Cable");
    assert.deepEqual(await readFile(await fcc.download(cable, dir)), zip);
    assert.equal(asked, 2);
    assert.deepEqual(time.waits, [15_000]);
    assert.deepEqual(await readdir(dir), [cable.name]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
