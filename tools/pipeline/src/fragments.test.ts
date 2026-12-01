import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import {
  ALL_SLOTS_MASK,
  bestDownTier,
  matchesProfile,
  type Offer,
  profileFromOffers,
  slotMask,
  TERRESTRIAL_SLOT_MASK,
} from "@isp-map/core";
import {
  type Duck,
  openDuck,
  queryRows,
  runSqlFile,
  sqlString,
} from "./duck.ts";
import { FRAGMENTS } from "./fragments.ts";

/** The pipeline's SQL and packages/core must make the same profiles and the same matches. */

const TECHS = [0, 10, 40, 50, 60, 61, 70, 71, 72];
const DOWNS = [
  0.2, 1.5, 10, 25, 50, 100, 250, 300, 940, 1000, 1200, 2000, 8000,
];
const UPS = [0.2, 1, 3, 10, 20, 35, 100, 300, 500, 1000];

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

function pick<T>(next: () => number, list: readonly T[]): T {
  return list[Math.floor(next() * list.length)] as T;
}

function makeLocations(count: number): Map<number, Offer[]> {
  const next = random(42);
  const locations = new Map<number, Offer[]>();
  for (let id = 1; id <= count; id++) {
    const offers: Offer[] = [];
    const n = 1 + Math.floor(next() * 6);
    for (let i = 0; i < n; i++) {
      offers.push({
        tech: pick(next, TECHS),
        down: pick(next, DOWNS),
        up: pick(next, UPS),
        lowLatency: next() > 0.3,
      });
    }
    locations.set(id, offers);
  }
  return locations;
}

let duck: Duck;
let dir: string;
const locations = makeLocations(400);

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "isp-map-parity-"));
  duck = await openDuck(dir, { h3: false });
  const values = [...locations].flatMap(([id, offers]) =>
    offers.map(
      (o, i) =>
        `(${i + 1}, 'Test', ${id}, ${o.tech}, ${o.down}, ${o.up}, ${o.lowLatency}, 1, ${id % 7})`,
    ),
  );
  const file = path.join(dir, "offers.parquet");
  await duck.connection.run(
    `COPY (SELECT * FROM (VALUES ${values.join(", ")})
      AS t(provider_id, brand_name, location_id, tech, down, up, low_latency, block_geoid, h3))
     TO ${sqlString(file)} (FORMAT parquet)`,
  );
  await runSqlFile(duck, "state-tables.sql", {
    ...FRAGMENTS,
    parquet_glob: sqlString(file),
  });
});

after(async () => {
  duck.close();
  await rm(dir, { recursive: true, force: true });
});

test("the pipeline's SQL makes the same profiles as core", async () => {
  const rows = await queryRows(
    duck,
    "SELECT location_id, profile FROM locations",
  );
  assert.equal(rows.length, locations.size);
  for (const row of rows) {
    const offers = locations.get(Number(row.location_id)) ?? [];
    assert.equal(
      Number(row.profile),
      profileFromOffers(offers),
      `location ${row.location_id}`,
    );
  }
});

test("bb_match and bb_best agree with core", async () => {
  const masks = [
    TERRESTRIAL_SLOT_MASK,
    ALL_SLOTS_MASK,
    slotMask(["dsl", "fixedWireless"], true),
    slotMask(["fiber"], false),
    slotMask(["leoSatellite", "geoSatellite"], true),
  ];
  const rows = await queryRows(
    duck,
    `SELECT l.profile, m.mask, d.d, u.u,
       bb_match(l.profile, m.mask, d.d, u.u) AS ok,
       bb_best(l.profile, m.mask, u.u) AS best
     FROM (SELECT DISTINCT profile FROM locations) AS l,
       (VALUES ${masks.map((m) => `(${m})`).join(", ")}) AS m(mask),
       range(0, 7) AS d(d),
       range(0, 6) AS u(u)`,
  );
  assert.ok(rows.length > 1000);
  for (const row of rows) {
    const expected = matchesProfile(
      Number(row.profile),
      Number(row.mask),
      Number(row.d),
      Number(row.u),
    );
    assert.equal(row.ok, expected, JSON.stringify(row));
    assert.equal(
      Number(row.best),
      bestDownTier(Number(row.profile), Number(row.mask), Number(row.u)),
      JSON.stringify(row),
    );
  }
});

test("a location's mix holds each ground provider's own profile there", async () => {
  const members = await queryRows(
    duck,
    `SELECT location_id, member.isp_id AS isp_id, member.profile AS profile
     FROM (SELECT location_id, unnest(members) AS member FROM location_mixes)
     ORDER BY ALL`,
  );
  const own = await queryRows(
    duck,
    "SELECT location_id, provider_id AS isp_id, profile FROM isp_locations ORDER BY ALL",
  );
  assert.ok(own.length > 100);
  assert.deepEqual(members, own);
  const unsorted = await queryRows(
    duck,
    `SELECT count(*) AS n FROM location_mixes
     WHERE members <> list_sort(members)`,
  );
  assert.equal(Number(unsorted[0]?.n), 0, "members are in provider order");
});
