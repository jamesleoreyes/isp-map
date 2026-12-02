import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { profileFromOffers, TECH } from "@isp-map/core";
import type { Db } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { cellAnswer, lookupAnswer, satelliteAnswer } from "@isp-map/validation";
import { cellToParent, latLngToCell } from "h3-js";
import { z } from "zod/mini";
import { createApp, type LogEntry } from "./app.ts";
import type { BlockFinder } from "./lib/census.ts";

let db: Db;
let close: () => Promise<void>;

// A point in Providence, placed the FCC's way: the resolution-8 parent of
// its resolution-9 cell. Its cell has 10 homes: 6 with Ripple Fiber and
// Copperline's DSL, 4 with DSL only. The point's block has 2 of the DSL-only
// homes; another block lies wholly in the next cell over.
const POINT = { lat: 41.8236, lng: -71.4222 };
const CELL = cellToParent(latLngToCell(POINT.lat, POINT.lng, 9), 8);
const NEXT_CELL = "882a33aca1fffff";
const BLOCK = "440070001001000";
const OTHER_BLOCK = "440070001001001";
const id = (h3: string) => BigInt(`0x${h3}`);

const fiber = { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true };
const dsl = { tech: TECH.copper, down: 25, up: 3, lowLatency: true };
const fiberAndDsl = profileFromOffers([fiber, dsl]);
const dslOnly = profileFromOffers([dsl]);
const fiberOnly = profileFromOffers([fiber]);

before(async () => {
  ({ db, close } = await createTestDb());
  await createTestVintage(db, "2025-06", {
    cells: [`(${id(CELL)}, 10)`],
    coverage: [
      `(${id(CELL)}, 0, ${fiberAndDsl}, 6)`,
      `(${id(CELL)}, 0, ${dslOnly}, 4)`,
      `(${id(CELL)}, 777, ${fiberOnly}, 6)`,
      `(${id(CELL)}, 888, ${dslOnly}, 10)`,
    ],
    block_offers: [
      `(${BLOCK}, ${id(CELL)}, 0, 0, NULL, NULL, NULL, 2)`,
      `(${BLOCK}, ${id(CELL)}, 888, 10, 25, 3, true, 2)`,
      `(${OTHER_BLOCK}, ${id(NEXT_CELL)}, 0, 0, NULL, NULL, NULL, 5)`,
      `(${OTHER_BLOCK}, ${id(NEXT_CELL)}, 777, 50, 2000, 2000, true, 5)`,
    ],
    satellite_offers: [
      `('RI', 430076, 61, 280, 30, true, 340000, 0.99)`,
      `('RI', 130627, 60, 100, 5, false, 341883, 1)`,
    ],
    isps: [
      `(777, 'Ripple Fiber', 'ripple-fiber', 'Ripple Fiber', 11, 1, false)`,
      `(888, 'Copperline', 'copperline', 'Copperline', 10, 4, false)`,
      `(430076, 'Starlink', 'starlink', 'Starlink', 340000, 16, true)`,
      `(130627, 'HughesNet', 'hughesnet', 'HughesNet', 341883, 32, true)`,
    ],
    isp_brands: [`(888, 10, 'Copperline DSL', 'Copperline Telephone', 10)`],
  });
});

after(async () => close());

/** An app whose Census answers with `findBlock`, and whose log lines are kept. */
function appWith(
  findBlock: BlockFinder,
  lookupLimit = { limit: 100, windowMs: 60_000 },
) {
  const logs: LogEntry[] = [];
  const app = createApp({
    db,
    webOrigins: ["http://localhost:3000"],
    log: (entry) => logs.push(entry),
    findBlock,
    limits: { lookups: lookupLimit },
  });
  return { app, logs };
}

function lookup(app: ReturnType<typeof createApp>, body: unknown) {
  return app.request("/v1/2025-06/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function cellAt(
  app: ReturnType<typeof createApp>,
  h3: string,
  query = "",
) {
  const res = await app.request(`/v1/2025-06/cells/${h3}?${query}`);
  return {
    res,
    body: res.status === 200 ? z.parse(cellAnswer, await res.json()) : null,
  };
}

test("a cell answers with its homes, its matches, and every ground provider, kept for good", async () => {
  const { app } = appWith(async () => BLOCK);
  const { res, body } = await cellAt(app, CELL);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control") ?? "", /immutable/);
  const { boundary, ...counts } = body?.cell ?? { boundary: [] };
  assert.deepEqual(counts, { h3: CELL, resolution: 8, homes: 10, matched: 6 });
  assert.equal(
    boundary.length,
    7,
    "a hexagon's six corners, closed as GeoJSON writes them",
  );
  assert.deepEqual(boundary[0], boundary[6]);
  assert.deepEqual(
    body?.isps.map((isp) => [isp.isp.slug, isp.homes, isp.matched]),
    [
      ["ripple-fiber", 6, 6],
      ["copperline", 10, 0],
    ],
  );
  assert.deepEqual(body?.isps[1]?.offers, [
    {
      group: "dsl",
      lowLatency: true,
      down: 2,
      up: 2,
      homes: 10,
      fastest: { down: 2, up: 2, homes: 10 },
      slower: [],
    },
  ]);
});

test("a cell's matches follow the filter and its ISP, as the tile does", async () => {
  const { app } = appWith(async () => BLOCK);
  const dslSpeed = await cellAt(app, CELL, "down=25&up=3&isp=copperline");
  assert.equal(dslSpeed.body?.cell.matched, 10);
  const fast = await cellAt(app, CELL, "isp=copperline");
  assert.equal(fast.body?.cell.matched, 0);
  const unknown = await cellAt(app, CELL, "isp=nobody");
  assert.equal(unknown.res.status, 404);
});

test("a state's satellite offers answer, the widest first, kept for good", async () => {
  const { app } = appWith(async () => BLOCK);
  const res = await app.request("/v1/2025-06/satellite/RI");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control") ?? "", /immutable/);
  const body = z.parse(satelliteAnswer, await res.json());
  assert.deepEqual(
    body.map((offer) => [offer.isp.slug, offer.group, offer.share]),
    [
      ["hughesnet", "geoSatellite", 1],
      ["starlink", "leoSatellite", 0.99],
    ],
  );
  const none = await app.request("/v1/2025-06/satellite/NC");
  assert.deepEqual(await none.json(), []);
});

test("only a real state, written as its USPS code, has satellite offers", async () => {
  const { app } = appWith(async () => BLOCK);
  const unknown = await app.request("/v1/2025-06/satellite/ZZ");
  assert.equal(unknown.status, 404);
  const lower = await app.request("/v1/2025-06/satellite/ri");
  assert.equal(lower.status, 400);
});

test("only a cell at a map resolution is there", async () => {
  const { app } = appWith(async () => BLOCK);
  const fine = latLngToCell(POINT.lat, POINT.lng, 9);
  assert.equal((await cellAt(app, fine)).res.status, 404);
  assert.equal((await cellAt(app, "8ffffffffffffff")).res.status, 404);
  assert.equal((await cellAt(app, "not-a-cell")).res.status, 400);
});

test("a point in a block with homes in its cell answers for those homes", async () => {
  const { app, logs } = appWith(async () => BLOCK);
  const res = await lookup(app, POINT);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  const body = z.parse(lookupAnswer, await res.json());
  assert.deepEqual(body.place, {
    kind: "blockCell",
    homes: 2,
    block: BLOCK,
    h3: CELL,
    state: "RI",
  });
  assert.deepEqual(body.offers, [
    {
      isp: { id: 888, slug: "copperline", name: "Copperline DSL" },
      tech: TECH.copper,
      group: "dsl",
      maxDown: 25,
      maxUp: 3,
      lowLatency: true,
      homes: 2,
    },
  ]);
  assert.deepEqual(
    body.nearby.map((isp) => [isp.isp.name, isp.homes, "matched" in isp]),
    [["Ripple Fiber", 6, false]],
  );
  assert.deepEqual(
    body.satellite.map((offer) => [offer.isp.name, offer.share]),
    [
      ["HughesNet", 1],
      ["Starlink", 0.99],
    ],
  );
  assert.ok(logs.some((entry) => entry.outcome === "blockCell"));
});

test("a point whose block has no homes in its cell answers for the whole block", async () => {
  const { app } = appWith(async () => OTHER_BLOCK);
  const body = z.parse(lookupAnswer, await (await lookup(app, POINT)).json());
  assert.equal(body.place.kind, "block");
  assert.equal(body.place.homes, 5);
  assert.equal(body.offers[0]?.maxDown, 2000);
  assert.deepEqual(
    body.nearby.map((isp) => isp.isp.slug),
    ["copperline"],
    "a provider reporting for the block isn't nearby",
  );
});

test("when the Census can't answer, the cell answers, and the point is never logged", async () => {
  const { app, logs } = appWith(async () => {
    throw new Error(`timed out at ${POINT.lat},${POINT.lng}`);
  });
  const res = await lookup(app, { ...POINT, state: "RI" });
  assert.equal(res.status, 200);
  const body = z.parse(lookupAnswer, await res.json());
  assert.deepEqual(body.place, {
    kind: "cell",
    homes: 10,
    block: null,
    h3: CELL,
    state: "RI",
  });
  assert.deepEqual(body.offers, []);
  assert.equal(body.nearby.length, 2);
  assert.equal(body.satellite.length, 2, "the state comes from the request");
  assert.ok(logs.some((entry) => entry.event === "census_failed"));
  assert.ok(logs.some((entry) => entry.outcome === "censusFailed"));
  const logged = JSON.stringify(logs);
  assert.ok(!logged.includes("41.82") && !logged.includes("71.42"), logged);
});

test("a lookup's body is checked: a point on the map, as JSON, and small", async () => {
  const { app } = appWith(async () => BLOCK);
  assert.equal((await lookup(app, { lat: 91, lng: 0 })).status, 400);
  assert.equal((await lookup(app, { lat: "41", lng: -71 })).status, 400);
  const garbled = await app.request("/v1/2025-06/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{ not json",
  });
  assert.equal(garbled.status, 400);
  assert.equal(
    ((await garbled.json()) as { error: string }).error,
    "UNREADABLE",
  );
  const huge = await lookup(app, { ...POINT, padding: "x".repeat(2_000) });
  assert.equal(huge.status, 413);
  assert.equal((await lookup(app, POINT)).status, 200);
  const unknown = await app.request("/v1/2024-06/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(POINT),
  });
  assert.equal(unknown.status, 404);
});

test("a caller who looks up too much is asked to wait", async () => {
  const { app } = appWith(async () => BLOCK, { limit: 1, windowMs: 60_000 });
  assert.equal((await lookup(app, POINT)).status, 200);
  const refused = await lookup(app, POINT);
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get("Retry-After"), "60");
});

test("the site may send a lookup from the browser", async () => {
  const { app } = appWith(async () => BLOCK);
  const res = await app.request("/v1/2025-06/lookup", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:3000",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(
    res.headers.get("Access-Control-Allow-Origin"),
    "http://localhost:3000",
  );
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /POST/);
});
