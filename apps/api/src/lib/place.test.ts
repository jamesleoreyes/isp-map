import assert from "node:assert/strict";
import { test } from "node:test";
import {
  profileFromOffers,
  slotMask,
  TECH,
  TERRESTRIAL_GROUPS,
} from "@isp-map/core";
import type { BlockOffer } from "@isp-map/db";
import { cellIsps, summarizeCell } from "./cell-summary.ts";
import { placeUnit, unitOffers } from "./place-offers.ts";

const CELL = "882a33aca9fffff";
const NEXT_CELL = "882a33aca1fffff";

function offer(
  h3: string,
  ispId: number,
  tech: number,
  speeds: [number, number, boolean] | null,
  homes: number,
): BlockOffer {
  const [maxDown, maxUp, lowLatency] = speeds ?? [null, null, null];
  return { h3, ispId, tech, maxDown, maxUp, lowLatency, homes };
}

const BLOCK = [
  offer(CELL, 0, 0, null, 3),
  offer(CELL, 777, TECH.fiber, [1000, 1000, true], 2),
  offer(CELL, 888, TECH.copper, [25, 3, true], 3),
  offer(NEXT_CELL, 0, 0, null, 1),
  offer(NEXT_CELL, 777, TECH.fiber, [2000, 2000, true], 1),
  offer(NEXT_CELL, 888, TECH.copper, [10, 1, false], 1),
  offer(CELL, 999, TECH.licensedWireless, [0, 0, true], 3),
];

test("an offer the FCC writes as 0/0 is slow service, kept as the map counts it", () => {
  const { offers } = unitOffers(placeUnit(BLOCK, CELL)?.rows ?? []);
  const slow = offers.find((o) => o.ispId === 999);
  assert.deepEqual([slow?.maxDown, slow?.maxUp, slow?.homes], [0, 0, 3]);
});

test("a place's offers are for its block's homes inside its cell", () => {
  const unit = placeUnit(BLOCK, CELL);
  assert.equal(unit?.kind, "blockCell");
  const { homes, offers } = unitOffers(unit?.rows ?? []);
  assert.equal(homes, 3);
  assert.deepEqual(
    offers.map((o) => [o.ispId, o.maxDown, o.homes]),
    [
      [777, 1000, 2],
      [888, 25, 3],
      [999, 0, 3],
    ],
  );
});

test("with none of its block's homes in its cell, the whole block answers", () => {
  const unit = placeUnit(BLOCK, "882a33acadfffff");
  assert.equal(unit?.kind, "block");
  const { homes, offers } = unitOffers(unit?.rows ?? []);
  assert.equal(homes, 4);
  assert.deepEqual(offers[0], {
    ispId: 777,
    tech: TECH.fiber,
    maxDown: 2000,
    maxUp: 2000,
    lowLatency: true,
    homes: 3,
  });
  assert.equal(
    offers[1]?.lowLatency,
    false,
    "low latency only if every part is",
  );
  assert.equal(placeUnit([], CELL), null);
});

const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);
const slowWireless = profileFromOffers([
  { tech: TECH.unlicensedWireless, down: 25, up: 3, lowLatency: false },
]);
const both = profileFromOffers([
  { tech: TECH.fiber, down: 300, up: 300, lowLatency: true },
  { tech: TECH.unlicensedWireless, down: 100, up: 20, lowLatency: true },
]);

test("a cell's providers come with their homes, matches and best tiers per slot", () => {
  const rows = [
    { ispId: 0, profile: fiber, homes: 6 },
    { ispId: 0, profile: slowWireless, homes: 4 },
    { ispId: 777, profile: fiber, homes: 6 },
    { ispId: 999, profile: slowWireless, homes: 4 },
    { ispId: 999, profile: both, homes: 1 },
  ];
  // 100/20 over any ground technology.
  const summaries = summarizeCell(rows, {
    mask: slotMask(TERRESTRIAL_GROUPS, false),
    minDown: 3,
    minUp: 3,
  });
  assert.equal(summaries.get(0)?.homes, 10);
  assert.equal(summaries.get(0)?.matched, 6);
  const wireless = summaries.get(999);
  assert.equal(wireless?.homes, 5);
  assert.equal(wireless?.matched, 1);
  // Each slot's homes all reach the same tiers, so those are the fastest
  // and none are slower.
  const uniform = (
    group: string,
    lowLatency: boolean,
    tier: number,
    n: number,
  ) => {
    const fastest = { down: tier, up: tier, homes: n };
    return { group, lowLatency, ...fastest, fastest, slower: [] };
  };
  assert.deepEqual(wireless?.offers, [
    uniform("fiber", true, 4, 1),
    uniform("fixedWireless", true, 3, 1),
    uniform("fixedWireless", false, 2, 4),
  ]);
  assert.deepEqual(
    cellIsps(summaries).map((s) => s.ispId),
    [777, 999],
  );
});

test("a provider's homes are counted by the tiers they reach together, the fastest first", () => {
  const fiberAt = (down: number, up: number) =>
    profileFromOffers([{ tech: TECH.fiber, down, up, lowLatency: true }]);
  const withDsl = profileFromOffers([
    { tech: TECH.fiber, down: 2000, up: 300, lowLatency: true },
    { tech: TECH.copper, down: 25, up: 3, lowLatency: true },
  ]);
  // No home gets both 2 Gig+ down and 500+ up, so the fastest any home
  // gets is 2 Gig+ / 100+, at the 3 homes whose fiber is 2000/300; the
  // rest get 1 Gig+ / 500+ or 250+ / 100+.
  const summaries = summarizeCell(
    [
      { ispId: 777, profile: fiberAt(1000, 1000), homes: 4 },
      { ispId: 777, profile: fiberAt(2000, 300), homes: 2 },
      { ispId: 777, profile: withDsl, homes: 1 },
      { ispId: 777, profile: fiberAt(300, 300), homes: 5 },
    ],
    null,
  );
  assert.deepEqual(summaries.get(777)?.offers[0], {
    group: "fiber",
    lowLatency: true,
    down: 6,
    up: 5,
    homes: 12,
    fastest: { down: 6, up: 4, homes: 3 },
    slower: [
      { down: 5, up: 5, homes: 4 },
      { down: 4, up: 4, homes: 5 },
    ],
  });
});

test("without a filter, nothing is matched", () => {
  const summaries = summarizeCell(
    [{ ispId: 777, profile: fiber, homes: 2 }],
    null,
  );
  assert.equal(summaries.get(777)?.matched, 0);
  assert.equal(summaries.get(777)?.offers[0]?.down, 5);
});
