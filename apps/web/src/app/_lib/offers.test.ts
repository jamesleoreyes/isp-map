import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, type Filter, TECH } from "@isp-map/core";
import {
  cellArea,
  cellIspMeets,
  offerMeets,
  offerSpeed,
  percent,
  reach,
  theHomes,
  tierPair,
} from "./offers.ts";

const filter = (changes: Partial<Filter>): Filter => ({
  ...DEFAULT_FILTER,
  tech: [...DEFAULT_FILTER.tech],
  ...changes,
});

const fiber = {
  tech: TECH.fiber,
  maxDown: 1000,
  maxUp: 1000,
  lowLatency: true,
};
const dsl = { tech: TECH.copper, maxDown: 25, maxUp: 3, lowLatency: true };
const slowWireless = {
  tech: TECH.unlicensedWireless,
  maxDown: 100,
  maxUp: 20,
  lowLatency: false,
};
const starlink = {
  tech: TECH.leoSatellite,
  maxDown: 280,
  maxUp: 30,
  lowLatency: true,
};

test("an offer meets the filter as a home on the map would", () => {
  const standard = filter({});
  assert.equal(offerMeets(fiber, standard), true);
  assert.equal(offerMeets(dsl, standard), false, "25/3 is under 100/20");
  assert.equal(offerMeets(dsl, filter({ down: 2, up: 2 })), true);
  assert.equal(
    offerMeets(starlink, standard),
    false,
    "satellite is off by default",
  );
  assert.equal(offerMeets(starlink, filter({ tech: ["satellite"] })), true);
  assert.equal(offerMeets(slowWireless, standard), true);
  assert.equal(
    offerMeets(slowWireless, filter({ lowLatency: true })),
    false,
    "high latency fails the low-latency filter",
  );
});

test("a nearby provider meets the filter by its best tiers", () => {
  const isp = {
    isp: { id: 1, slug: "a", name: "A" },
    homes: 4,
    offers: [
      {
        group: "fixedWireless" as const,
        lowLatency: false,
        down: 3,
        up: 3,
        homes: 4,
      },
    ],
  };
  assert.equal(cellIspMeets(isp, filter({})), true);
  assert.equal(cellIspMeets(isp, filter({ lowLatency: true })), false);
  assert.equal(
    cellIspMeets({ ...isp, matched: 0 }, filter({})),
    false,
    "a cell's own count wins",
  );
});

test("tiers, shares, homes and areas read plainly", () => {
  assert.equal(offerSpeed(0, 0), "Under 10/1 Mbps");
  assert.equal(offerSpeed(1000, 35), "Up to 1 Gbps / 35 Mbps");
  assert.equal(tierPair(5, 4), "1 Gig+ / 100+ Mbps");
  assert.equal(tierPair(1, 1), "under 25 / under 3 Mbps");
  assert.equal(percent(1, 1000), "under 1%");
  assert.equal(percent(999, 1000), "over 99%");
  assert.equal(percent(1, 2), "50%");
  assert.equal(reach(18, 18), "All 18 homes");
  assert.equal(reach(6, 18), "6 of 18 homes");
  assert.equal(reach(1, 1), "This home");
  assert.equal(reach(2, 2), "Both homes");
  assert.equal(theHomes(1), "the home");
  assert.equal(theHomes(1200), "the 1,200 homes");
  assert.equal(cellArea(8), "about 0.3 sq mi");
  assert.equal(cellArea(6), "about 14 sq mi");
  assert.equal(cellArea(3), "about 4,800 sq mi");
});
