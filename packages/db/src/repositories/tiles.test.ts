import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  profileFromOffers,
  slotMask,
  TECH,
  TERRESTRIAL_SLOT_MASK,
} from "@isp-map/core";
import type { Db } from "../client.ts";
import { createTestDb, createTestVintage } from "../testing.ts";
import { ispHomesIn, listIsps } from "./isps.ts";
import { cellShares } from "./tiles.ts";
import { activeVintage } from "./vintages.ts";

let db: Db;
let close: () => Promise<void>;
let schema: string;

// Two cells: one with 10 homes (6 on fiber, 4 on DSL only), one with 5 homes
// and no ground service. Cell ids are decimal; to_hex gives them back in hex.
const FIBER_CELL = BigInt("0x882a33aca9fffff");
const RURAL_CELL = BigInt("0x8844de9629fffff");
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);
const dsl = profileFromOffers([
  { tech: TECH.copper, down: 25, up: 3, lowLatency: true },
]);
const geo = profileFromOffers([
  { tech: TECH.geoSatellite, down: 100, up: 5, lowLatency: false },
]);

before(async () => {
  ({ db, close } = await createTestDb());
  schema = await createTestVintage(db, "2025-06", {
    cells: [`(${FIBER_CELL}, 10)`, `(${RURAL_CELL}, 5)`],
    coverage: [
      `(${FIBER_CELL}, 0, ${fiber}, 6)`,
      `(${FIBER_CELL}, 0, ${dsl}, 4)`,
      `(${RURAL_CELL}, 0, ${geo}, 5)`,
      `(${FIBER_CELL}, 777, ${fiber}, 6)`,
    ],
    isps: [
      `(777, 'Ripple Fiber', 'ripple-fiber', 'Ripple Fiber', 6, 1, false)`,
      `(130627, 'HughesNet', 'hughesnet', 'HughesNet', 15, 32, true)`,
    ],
  });
});

after(async () => close());

function byCell(rows: Awaited<ReturnType<typeof cellShares>>) {
  return new Map(rows.map((row) => [row.h3, row]));
}

test("the live vintage is the one just made", async () => {
  const vintage = await activeVintage(db);
  assert.equal(vintage?.schemaName, schema);
});

test("each cell's matching homes are summed from its profiles", async () => {
  const rows = byCell(
    await cellShares(db, schema, {
      cells: [FIBER_CELL, RURAL_CELL, BigInt("0x882a33aaa1fffff")],
      ispId: 0,
      mask: TERRESTRIAL_SLOT_MASK,
      minDown: 3,
      minUp: 3,
    }),
  );
  assert.equal(rows.size, 2, "a cell with no homes has no row");
  assert.deepEqual(rows.get("882a33aca9fffff"), {
    h3: "882a33aca9fffff",
    homes: 10,
    matched: 6,
    best: 5,
  });
  assert.deepEqual(rows.get("8844de9629fffff"), {
    h3: "8844de9629fffff",
    homes: 5,
    matched: 0,
    best: 0,
  });
});

test("any speed on DSL counts the DSL homes", async () => {
  const [row] = await cellShares(db, schema, {
    cells: [FIBER_CELL],
    ispId: 0,
    mask: slotMask(["dsl"], false),
    minDown: 1,
    minUp: 0,
  });
  assert.equal(row?.matched, 4);
});

test("one ISP's share counts only its homes, against every home in the cell", async () => {
  const [row] = await cellShares(db, schema, {
    cells: [FIBER_CELL],
    ispId: 777,
    mask: TERRESTRIAL_SLOT_MASK,
    minDown: 1,
    minUp: 0,
  });
  assert.equal(row?.homes, 10);
  assert.equal(row?.matched, 6);
});

test("ISPs list the most homes first", async () => {
  const isps = await listIsps(db, schema);
  assert.deepEqual(
    isps.map((isp) => isp.slug),
    ["hughesnet", "ripple-fiber"],
  );
  assert.equal(isps[0]?.isSatellite, true);
});

test("each ground ISP's homes across a view's cells, the most first", async () => {
  assert.deepEqual(await ispHomesIn(db, schema, [FIBER_CELL, RURAL_CELL]), [
    { ispId: 777, homes: 6 },
  ]);
  assert.deepEqual(await ispHomesIn(db, schema, [RURAL_CELL]), []);
  assert.deepEqual(await ispHomesIn(db, schema, []), []);
});
