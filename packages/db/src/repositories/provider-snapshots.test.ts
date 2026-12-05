import assert from "node:assert/strict";
import { test } from "node:test";
import { SNAPSHOT_VERSION } from "@isp-map/core";
import { createTestDb, createTestVintage } from "../testing.ts";
import {
  publishSnapshot,
  SNAPSHOT_CHUNK_BYTES,
  snapshotChunks,
  snapshotManifest,
} from "./provider-snapshots.ts";

test("only a complete, immutable publication with the vintage's fingerprint is visible", async (t) => {
  const { db, close } = await createTestDb();
  t.after(close);
  const vintageId = "2026-06";
  const fingerprint = "test";
  await createTestVintage(db, vintageId);
  const first = Buffer.alloc(SNAPSHOT_CHUNK_BYTES, 7);
  const last = Buffer.from([3, 4]);
  const manifest = {
    vintageId,
    fingerprint,
    version: SNAPSHOT_VERSION,
    sha256: "same",
    rawBytes: first.length + 2,
    compressedBytes: first.length + 2,
  };
  async function* parts(...buffers: Buffer[]) {
    yield* buffers;
  }
  await assert.rejects(
    publishSnapshot(db, manifest, parts(first)),
    /Incomplete/,
  );
  assert.equal(await snapshotManifest(db, vintageId, fingerprint), undefined);
  await assert.rejects(
    publishSnapshot(db, manifest, parts(last, first)),
    /chunk size/,
  );
  await assert.rejects(
    publishSnapshot(
      db,
      { ...manifest, fingerprint: "changed" },
      parts(first, last),
    ),
    /match/,
  );
  await Promise.all([
    publishSnapshot(db, manifest, parts(first, last)),
    publishSnapshot(db, manifest, parts(first, last)),
  ]);
  const stored = await snapshotManifest(db, vintageId, fingerprint);
  assert.ok(stored);
  const read = [];
  for await (const chunk of snapshotChunks(db, stored)) read.push(chunk);
  assert.deepEqual(read, [first, last]);
  await assert.rejects(
    publishSnapshot(db, { ...manifest, sha256: "changed" }, parts(first, last)),
    /already published/,
  );
});
