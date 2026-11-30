import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { profileFromOffers, TECH } from "@isp-map/core";
import type { Db } from "../client.ts";
import { createTestDb, createTestVintage } from "../testing.ts";
import { listIspBrands } from "./isps.ts";
import { blockOffers, cellProfiles, satelliteOffers } from "./places.ts";

let db: Db;
let close: () => Promise<void>;
let schema: string;

// A block split across two cells: 3 homes in the first, 1 in the second.
const BLOCK = "440070001001000";
const CELL = "882a33aca9fffff";
const NEXT_CELL = "882a33aca1fffff";
const id = (h3: string) => BigInt(`0x${h3}`);
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);

before(async () => {
  ({ db, close } = await createTestDb());
  schema = await createTestVintage(db, "2025-06", {
    block_offers: [
      `(${BLOCK}, ${id(CELL)}, 0, 0, NULL, NULL, NULL, 3)`,
      `(${BLOCK}, ${id(CELL)}, 777, 50, 1000, 1000, true, 2)`,
      `(${BLOCK}, ${id(NEXT_CELL)}, 0, 0, NULL, NULL, NULL, 1)`,
      `(${BLOCK}, ${id(NEXT_CELL)}, 777, 50, 500, 500, true, 1)`,
      `(440070001001001, ${id(CELL)}, 0, 0, NULL, NULL, NULL, 9)`,
    ],
    coverage: [
      `(${id(CELL)}, 0, ${fiber}, 2)`,
      `(${id(CELL)}, 777, ${fiber}, 2)`,
    ],
    satellite_offers: [
      `('RI', 430076, 61, 280, 30, true, 340000, 0.99)`,
      `('RI', 130627, 60, 100, 5, false, 341883, 1)`,
      `('NC', 130627, 60, 100, 5, false, 4377532, 1)`,
    ],
    isp_brands: [
      `(777, 50, 'Ripple Fiber', 'Ripple Fiber LLC', 6)`,
      `(777, 10, 'Ripple DSL', 'Ripple Telephone', 2)`,
    ],
  });
});

after(async () => close());

test("a block's units come back with each provider's offers, and provider 0's homes", async () => {
  const rows = await blockOffers(db, schema, BLOCK);
  assert.equal(rows.length, 4);
  const inCell = rows.filter((row) => row.h3 === CELL);
  assert.deepEqual(inCell[0], {
    h3: CELL,
    ispId: 0,
    tech: 0,
    maxDown: null,
    maxUp: null,
    lowLatency: null,
    homes: 3,
  });
  assert.deepEqual(inCell[1], {
    h3: CELL,
    ispId: 777,
    tech: 50,
    maxDown: 1000,
    maxUp: 1000,
    lowLatency: true,
    homes: 2,
  });
  assert.equal(rows.filter((row) => row.h3 === NEXT_CELL).length, 2);
  assert.deepEqual(await blockOffers(db, schema, "440070001001999"), []);
});

test("a cell's profiles come back as numbers, for every provider and each one", async () => {
  const rows = await cellProfiles(db, schema, CELL);
  assert.deepEqual(
    rows.sort((a, b) => a.ispId - b.ispId),
    [
      { ispId: 0, profile: fiber, homes: 2 },
      { ispId: 777, profile: fiber, homes: 2 },
    ],
  );
  assert.deepEqual(await cellProfiles(db, schema, NEXT_CELL), []);
});

test("a state's satellite offers come back widest first", async () => {
  const rows = await satelliteOffers(db, schema, "RI");
  assert.deepEqual(
    rows.map((row) => [row.ispId, row.share]),
    [
      [130627, 1],
      [430076, 0.99],
    ],
  );
  assert.equal(rows[1]?.maxDown, 280);
  assert.equal(rows[1]?.lowLatency, true);
});

test("brands come back for each provider and technology", async () => {
  const brands = await listIspBrands(db, schema);
  assert.deepEqual(
    brands.sort((a, b) => a.tech - b.tech),
    [
      { ispId: 777, tech: 10, name: "Ripple DSL" },
      { ispId: 777, tech: 50, name: "Ripple Fiber" },
    ],
  );
});
