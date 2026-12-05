import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { snapshotChunks, snapshotManifest } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { openDuck, sqlString } from "./duck.ts";
import { publishBuildSnapshot } from "./provider-snapshot.ts";

test("a saved build publishes the two coarse levels in deterministic cell and provider order", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "provider-snapshot-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const duck = await openDuck(dir, { h3: false });
  t.after(() => duck.close());
  const { db, close } = await createTestDb();
  t.after(close);
  const vintage = { id: "2026-06", fingerprint: "test", asOf: "2026-06-30" };
  await createTestVintage(db, vintage.id);
  const coarse = BigInt("0x832a33fffffffff");
  const fine = BigInt("0x842a33bffffffff");
  const street = BigInt("0x882a33aca9fffff");
  for (const [table, columns, values] of [
    ["cells", "h3,homes", `(${street},7),(${fine},8),(${coarse},9)`],
    [
      "cell_mixes",
      "h3,mix_id,homes",
      `(${fine},2,1),(${coarse},2,2),(${coarse},1,4),(${street},1,7)`,
    ],
    ["mixes", "mix_id,isp_id,profile", "(2,8,321),(2,7,123),(1,7,123)"],
  ]) {
    await duck.connection.run(
      `COPY (SELECT * FROM (VALUES ${values}) t(${columns})) TO ${sqlString(path.join(dir, `${table}.parquet`))} (FORMAT PARQUET)`,
    );
  }
  await assert.rejects(
    publishBuildSnapshot(duck, db, dir, { ...vintage, fingerprint: "wrong" }),
    /match/,
  );
  await publishBuildSnapshot(duck, db, dir, vintage);
  await publishBuildSnapshot(duck, db, dir, vintage);
  const m = await snapshotManifest(db, vintage.id, vintage.fingerprint);
  assert.ok(m);
  const chunks = [];
  for await (const chunk of snapshotChunks(db, m)) chunks.push(chunk);
  const bytes = gunzipSync(Buffer.concat(chunks));
  const len = bytes.readUInt32LE();
  const header = JSON.parse(bytes.subarray(4, 4 + len).toString());
  assert.deepEqual(header.groups, [
    [7, 123, 2],
    [8, 321, 1],
  ]);
  assert.equal(header.maxMix, 2);
  assert.deepEqual(header.levels, [
    { resolution: 3, cells: [[coarse.toString(16), 9, 2]] },
    { resolution: 4, cells: [[fine.toString(16), 8, 1]] },
  ]);
  const words = [];
  for (let off = 4 + len; off < bytes.length; off += 4)
    words.push(bytes.readUInt32LE(off));
  assert.deepEqual(words, [1, 2, 2, 1, 4, 2, 2, 2, 1]);
});
