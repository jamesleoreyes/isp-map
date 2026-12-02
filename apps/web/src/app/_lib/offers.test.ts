import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, type Filter, TECH } from "@isp-map/core";
import {
  cellArea,
  cellIspMeets,
  fastestOf,
  offerMeets,
  offerSpeed,
  percent,
  reach,
  shortPercent,
  theHomes,
  tierSpeed,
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

test("a nearby provider meets the filter only where one home gets both its download and upload", () => {
  // Its best download, 100+, is at homes with under 20 up, and its best
  // upload, 20+, at homes with under 100 down.
  const isp = {
    isp: { id: 1, slug: "a", name: "A" },
    homes: 30,
    offers: [
      {
        group: "fixedWireless" as const,
        lowLatency: true,
        down: 3,
        up: 3,
        homes: 30,
        fastest: { down: 3, up: 2, homes: 10 },
        slower: [{ down: 2, up: 3, homes: 20 }],
      },
    ],
  };
  assert.equal(cellIspMeets(isp, filter({})), false, "no home gets 100/20");
  assert.equal(cellIspMeets(isp, filter({ up: 2 })), true, "100/3");
  assert.equal(cellIspMeets(isp, filter({ down: 2 })), true, "25/20");
  assert.equal(
    cellIspMeets(isp, filter({ up: 2, isps: ["b"] })),
    true,
    "the providers the filter names aren't asked",
  );
});

test("a nearby provider in an older answer meets the filter by its best tiers", () => {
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

test("a hexagon's offer leads with the fastest tiers some of its homes reach together", () => {
  // Its best upload, 100+, is at homes slower than 1 Gig+.
  const cached = {
    group: "cable" as const,
    lowLatency: true,
    down: 5,
    up: 4,
    homes: 120,
  };
  const fastest = { down: 5, up: 3, homes: 90 };
  assert.deepEqual(fastestOf({ ...cached, fastest }), fastest);
  assert.deepEqual(
    fastestOf(cached),
    { down: 5, up: 4, homes: 120 },
    "an answer from before they were counted has only the best tiers",
  );
});

test("tiers, shares, homes and areas read plainly", () => {
  assert.equal(offerSpeed(0, 0), "Under 10/1 Mbps");
  assert.equal(offerSpeed(1000, 35), "1 Gbps / 35 Mbps");
  assert.equal(tierSpeed(5, 4), "1 Gig+ / 100+");
  assert.equal(tierSpeed(1, 1), "<25 / <3");
  assert.equal(percent(1, 1000), "under 1%");
  assert.equal(percent(999, 1000), "over 99%");
  assert.equal(percent(1, 2), "50%");
  assert.equal(shortPercent(1, 1000), "<1%");
  assert.equal(shortPercent(999, 1000), ">99%");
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
