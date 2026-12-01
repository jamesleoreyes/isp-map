import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  ALL_SLOTS_MASK,
  bestDownTier,
  matchesProfile,
  type Offer,
  profileFromOffers,
  slotMask,
  TECH,
  TERRESTRIAL_SLOT_MASK,
} from "@isp-map/core";
import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { bigintArray, queryRows } from "../rows.ts";
import { createTestDb, createTestVintage } from "../testing.ts";

/** The database's bb_match and bb_best must answer as packages/core does. */

let db: Db;
let close: () => Promise<void>;
let schema: string;

before(async () => {
  ({ db, close } = await createTestDb());
  schema = await createTestVintage(db, "2025-06");
});

after(async () => close());

const OFFERS: Offer[][] = [
  [],
  [{ tech: TECH.fiber, down: 2000, up: 2000, lowLatency: true }],
  [{ tech: TECH.cable, down: 1200, up: 35, lowLatency: true }],
  [
    { tech: TECH.copper, down: 25, up: 3, lowLatency: false },
    { tech: TECH.unlicensedWireless, down: 100, up: 20, lowLatency: false },
    { tech: TECH.geoSatellite, down: 100, up: 5, lowLatency: false },
  ],
  [
    { tech: TECH.licensedWireless, down: 300, up: 20, lowLatency: true },
    { tech: TECH.leoSatellite, down: 220, up: 25, lowLatency: true },
    { tech: TECH.fiber, down: 940, up: 940, lowLatency: true },
  ],
];

test("bb_match and bb_best agree with core for every filter", async () => {
  const profiles = OFFERS.map(profileFromOffers);
  const masks = [
    TERRESTRIAL_SLOT_MASK,
    ALL_SLOTS_MASK,
    slotMask(["dsl", "fixedWireless"], true),
    slotMask(["leoSatellite", "geoSatellite"], false),
  ];
  const rows = await queryRows<Record<string, string | number | boolean>>(
    db,
    sql`
      SELECT p::text AS p, m, d, u,
        ${sql.identifier(schema)}.bb_match(p, m, d, u) AS ok,
        ${sql.identifier(schema)}.bb_best(p, m, u) AS best
      FROM unnest(${bigintArray(profiles.map(String))}::bigint[]) AS p,
        unnest(${`{${masks.join(",")}}`}::integer[]) AS m,
        generate_series(0, 6) AS d,
        generate_series(0, 5) AS u
    `,
  );
  assert.equal(rows.length, profiles.length * masks.length * 7 * 6);
  for (const row of rows) {
    const [p, m, d, u] = [row.p, row.m, row.d, row.u].map(Number) as [
      number,
      number,
      number,
      number,
    ];
    assert.equal(row.ok, matchesProfile(p, m, d, u), JSON.stringify(row));
    assert.equal(Number(row.best), bestDownTier(p, m, u), JSON.stringify(row));
  }
});
