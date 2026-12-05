import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, test } from "node:test";
import { gzipSync } from "node:zlib";
import {
  profileFromOffers,
  SNAPSHOT_VERSION,
  type SnapshotHeader,
  slotMask,
  TECH,
} from "@isp-map/core";
import { cellSharesAnyOf, type Db, publishSnapshot } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { cellToParent, latLngToCell } from "h3-js";
import { createApp, type LogEntry } from "../../app.ts";
import { createVintageCache, type Servable } from "../vintages.ts";
import { ProviderSnapshots } from "./service.ts";

const fine = latLngToCell(39, -97, 4);
const coarse = cellToParent(fine, 3);
const rural = latLngToCell(45, -113, 3);
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);
const dsl = profileFromOffers([
  { tech: TECH.copper, down: 25, up: 3, lowLatency: false },
]);
const header: SnapshotHeader = {
  version: SNAPSHOT_VERSION,
  maxMix: 3,
  groups: [
    [7, fiber, 2],
    [8, dsl, 2],
  ],
  levels: [
    {
      resolution: 3,
      cells: [
        [coarse, 10, 3],
        [rural, 5, 0],
      ],
    },
    { resolution: 4, cells: [[fine, 10, 3]] },
  ],
};
const pairWords = [1, 4, 2, 2, 3, 3];
const select = {
  resolution: 3,
  ids: [7, 8],
  mask: slotMask(["fiber", "dsl"], false),
  minDown: 1,
  minUp: 0,
};
let db: Db;
let close: () => Promise<void>;
let current: Servable;
const active = async () => current;

async function publish(id: string, broken = false) {
  const meta = Buffer.from(JSON.stringify(header));
  const words = [1, 2, 2, 3, ...pairWords, ...pairWords];
  const raw = Buffer.alloc(4 + meta.length + words.length * 4);
  raw.writeUInt32LE(meta.length);
  meta.copy(raw, 4);
  for (const [i, n] of words.entries())
    raw.writeUInt32LE(n, 4 + meta.length + 4 * i);
  const payload = gzipSync(raw);
  await publishSnapshot(
    db,
    {
      vintageId: id,
      fingerprint: "test",
      version: SNAPSHOT_VERSION,
      compressedBytes: payload.length,
      rawBytes: raw.length,
      sha256: broken
        ? "invalid"
        : createHash("sha256").update(raw).digest("hex"),
    },
    (async function* () {
      yield payload;
    })(),
  );
}

before(async () => {
  ({ db, close } = await createTestDb());
  const cells = [coarse, fine].map((c) => BigInt(`0x${c}`));
  await createTestVintage(db, "2026-06", {
    cells: [...cells.map((c) => `(${c},10)`), `(${BigInt(`0x${rural}`)},5)`],
    isps: [
      "(7, 'A', 'provider-a', 'A', 6, 1, false)",
      "(8, 'B', 'provider-b', 'B', 5, 4, false)",
    ],
    coverage: cells.flatMap((c) => [
      `(${c},7,${fiber},6)`,
      `(${c},8,${dsl},5)`,
    ]),
    mixes: [`(1,7,${fiber})`, `(2,7,${fiber})`, `(2,8,${dsl})`, `(3,8,${dsl})`],
    cell_mixes: cells.flatMap((c) => [
      `(${c},1,4)`,
      `(${c},2,2)`,
      `(${c},3,3)`,
    ]),
  });
  const found = await createVintageCache(db).active();
  assert.ok(found);
  current = found;
  await publish(current.id);
});
after(async () => close());

test("the worker agrees with exact SQL across overlaps, filters and resolutions", async (t) => {
  const service = new ProviderSnapshots(db, () => {});
  t.after(() => service.close());
  service.activate(current);
  for (const [resolution, hexes] of [
    [3, [coarse, rural]],
    [4, [fine]],
  ] as const) {
    for (const [mask, minDown, minUp] of [
      [select.mask, 1, 0],
      [select.mask, 6, 0],
      [select.mask, 3, 3],
      [slotMask(["dsl"], true), 1, 0],
      [0, 1, 0],
    ] as const) {
      const selection = { ...select, resolution, mask, minDown, minUp };
      const [a, b] = await Promise.all([
        service.lookup(current, selection, active),
        service.lookup(current, selection, active),
      ]);
      assert.ok("cells" in a && "cells" in b);
      assert.equal(a.cells, b.cells);
      const sql = await cellSharesAnyOf(db, current.schema, {
        cells: hexes.map((c) => BigInt(`0x${c}`)),
        ispIds: select.ids,
        mask,
        minDown,
        minUp,
      });
      for (const row of sql) assert.deepEqual(a.cells.get(row.h3), row);
      assert.equal(a.cells.size, hexes.length);
    }
  }
});
test("switching releases and rolling back select only the matching snapshot", async (t) => {
  const next = { ...current, id: "2026-12" };
  await createTestVintage(db, next.id, {}, { activate: false });
  const service = new ProviderSnapshots(db, () => {});
  t.after(() => service.close());
  service.activate(current);
  assert.ok("cells" in (await service.lookup(current, select, active)));
  service.activate(next);
  assert.deepEqual(await service.lookup(current, select, async () => next), {
    fallback: "historical",
  });
  assert.deepEqual(await service.lookup(next, select, async () => next), {
    fallback: "missing",
  });
  service.activate(current);
  assert.ok("cells" in (await service.lookup(current, select, active)));
  await publish(next.id, true);
  service.activate(next);
  assert.deepEqual(await service.lookup(next, select, async () => next), {
    fallback: "failed",
  });
  const changed = { ...current, fingerprint: "other" };
  service.activate(changed);
  assert.deepEqual(await service.lookup(changed, select, async () => changed), {
    fallback: "missing",
  });
});
test("a cold caller returns to SQL after two seconds", async (t) => {
  const service = new ProviderSnapshots(db, () => {});
  t.after(() => service.close());
  const latch = Promise.withResolvers<Servable>();
  const start = performance.now();
  assert.deepEqual(await service.lookup(current, select, () => latch.promise), {
    fallback: "loading",
  });
  assert.ok(performance.now() - start >= 1900);
  latch.resolve(current);
});

test("the tile route uses the snapshot only for coarse multi-provider builds and preserves cached responses", async (t) => {
  const log: LogEntry[] = [];
  const snapshots = new ProviderSnapshots(db, (entry) => log.push(entry));
  t.after(() => snapshots.close());
  const app = createApp({
    db,
    snapshots,
    webOrigins: [],
    log: (entry) => log.push(entry),
  });
  const baseline = createApp({ db, webOrigins: [] });
  for (const [path, fast] of [
    ["3/1/3.mvt?isp=provider-a,provider-b", true],
    ["5/7/12.mvt?isp=provider-a,provider-b", true],
    ["6/14/24.mvt?isp=provider-a,provider-b", false],
    ["3/1/3.mvt?isp=provider-a", false],
    ["3/1/3.mvt", false],
  ] as const) {
    const url = `/v1/${current.id}/tiles/${path}`;
    const response = await app.request(url);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("Server-Timing")?.includes("snapshot;"),
      fast,
    );
    assert.equal(log.at(-1)?.outcome, "built");
    const expected = await baseline.request(url);
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      Buffer.from(await expected.arrayBuffer()),
    );
    assert.match(response.headers.get("Cache-Control") ?? "", /immutable/);
    await app.request(url);
    assert.equal(log.at(-1)?.outcome, "cached");
  }
});

test("a backfill becomes available to the running API after its retry interval", async (t) => {
  const late = { ...current, id: "2027-06" };
  await createTestVintage(db, late.id, {}, { activate: false });
  const service = new ProviderSnapshots(db, () => {});
  t.after(() => service.close());
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const lookup = () => service.lookup(late, select, async () => late);
  service.activate(late);
  assert.deepEqual(await lookup(), { fallback: "missing" });
  await publish(late.id);
  assert.deepEqual(await lookup(), { fallback: "missing" });
  now += 60_001;
  assert.ok("cells" in (await lookup()));
});
