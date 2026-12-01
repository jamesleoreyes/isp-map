import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_FILTER,
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  MAX_FILTER_ISPS,
} from "./filter.ts";
import {
  changedFilterParams,
  filterFromParams,
  filterParams,
  filterQuery,
} from "./filter-params.ts";
import { slotMask, TERRESTRIAL_SLOT_MASK } from "./profile.ts";

function fromQuery(query: string): Filter {
  const params = new URLSearchParams(query);
  return filterFromParams((key) => params.get(key));
}

test("the default is 100/20 on the ground", () => {
  assert.equal(filterMask({ ...DEFAULT_FILTER }), TERRESTRIAL_SLOT_MASK);
  assert.equal(filterMinDown({ ...DEFAULT_FILTER }), 3);
  assert.equal(filterMinUp({ ...DEFAULT_FILTER }), 3);
});

test("satellite counts both orbits, and low latency leaves out geostationary", () => {
  const filter: Filter = { ...DEFAULT_FILTER, tech: ["satellite"] };
  assert.equal(
    filterMask(filter),
    slotMask(["leoSatellite", "geoSatellite"], false),
  );
  assert.equal(
    filterMask({ ...filter, lowLatency: true }),
    slotMask(["leoSatellite"], false),
  );
});

test("low latency also leaves out high-latency DSL and fixed wireless", () => {
  const filter: Filter = { ...DEFAULT_FILTER, lowLatency: true };
  assert.equal(
    filterMask(filter),
    slotMask(["fiber", "cable", "dsl", "fixedWireless"], true),
  );
  assert.notEqual(filterMask(filter), TERRESTRIAL_SLOT_MASK);
});

test("a filter survives its own address", () => {
  const filter: Filter = {
    tech: ["fiber", "satellite"],
    down: 5,
    up: 4,
    lowLatency: true,
    isps: ["google-fiber"],
  };
  assert.deepEqual(fromQuery(filterQuery(filter)), filter);
  assert.deepEqual(fromQuery(filterQuery({ ...DEFAULT_FILTER })), {
    ...DEFAULT_FILTER,
  });
});

test("addresses write speeds in Mbps, in a fixed order", () => {
  assert.equal(
    filterQuery({ ...DEFAULT_FILTER }),
    "tech=fiber%2Ccable%2Cfw%2Cdsl&down=100&up=20&ll=0&isp=",
  );
  assert.deepEqual(
    filterParams({ ...DEFAULT_FILTER, tech: ["dsl", "fiber"] })[0],
    ["tech", "fiber,dsl"],
  );
});

test("the site's address keeps only what differs from the default", () => {
  assert.deepEqual(changedFilterParams({ ...DEFAULT_FILTER }), []);
  assert.deepEqual(changedFilterParams({ ...DEFAULT_FILTER, down: 1 }), [
    ["down", "any"],
  ]);
});

test("unreadable fields fall back to their defaults", () => {
  assert.deepEqual(fromQuery("tech=nope&down=fast&up=-3&ll=yes&isp=Bad Slug"), {
    ...DEFAULT_FILTER,
  });
});

test("a speed between tiers snaps down to the tier below it", () => {
  assert.equal(fromQuery("down=300").down, 4);
  assert.equal(fromQuery("down=any").down, 1);
  assert.equal(fromQuery("up=any").up, 0);
  assert.equal(fromQuery("up=50").up, 3);
});

test("several ISPs are written once each, in order, and read back so", () => {
  const filter: Filter = {
    ...DEFAULT_FILTER,
    isps: ["spectrum", "att", "spectrum"],
  };
  assert.match(filterQuery(filter), /&isp=att%2Cspectrum$/);
  assert.deepEqual(fromQuery(filterQuery(filter)).isps, ["att", "spectrum"]);
  assert.deepEqual(fromQuery("isp=spectrum,Bad Slug,att,att").isps, [
    "att",
    "spectrum",
  ]);
  const many = Array.from({ length: 14 }, (_, i) => `isp-${i + 10}`);
  assert.equal(fromQuery(`isp=${many.join(",")}`).isps.length, MAX_FILTER_ISPS);
});
