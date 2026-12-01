import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, type Filter } from "@isp-map/core";
import { coverageOf } from "./coverage.ts";

const filter = (changes: Partial<Filter>): Filter => ({
  ...DEFAULT_FILTER,
  tech: [...DEFAULT_FILTER.tech],
  ...changes,
});

// AT&T's DSL in a Charlotte hexagon: 100/20 at 9 homes, slower at the rest.
const dsl = {
  group: "dsl" as const,
  lowLatency: true,
  down: 3,
  up: 3,
  homes: 396,
  fastest: { down: 3, up: 3, homes: 9 },
  slower: [
    { down: 2, up: 3, homes: 5 },
    { down: 2, up: 2, homes: 18 },
    { down: 1, up: 1, homes: 364 },
  ],
};

test("an offer's homes split into those that match the filter and those that don't", () => {
  const { pairs, match, miss } = coverageOf(dsl, filter({}), "att");
  assert.deepEqual(
    pairs.map((p) => p.matches),
    [true, false, false, false],
  );
  assert.deepEqual([match, miss], [9, 387]);
  assert.equal(coverageOf(dsl, filter({ down: 1, up: 0 }), "att").match, 396);
  assert.equal(
    coverageOf(dsl, filter({ tech: ["fiber"] }), "att").match,
    0,
    "a technology the filter leaves out matches nowhere",
  );
});

test("high-latency service misses a low-latency filter", () => {
  const wireless = {
    ...dsl,
    group: "fixedWireless" as const,
    lowLatency: false,
  };
  assert.equal(coverageOf(wireless, filter({}), "att").match, 9);
  assert.equal(
    coverageOf(wireless, filter({ lowLatency: true }), "att").match,
    0,
  );
});

test("an answer from before the pairs were counted reads its best tiers as every home's", () => {
  const cached = {
    group: "dsl" as const,
    lowLatency: true,
    down: 3,
    up: 3,
    homes: 396,
  };
  const { pairs, match } = coverageOf(cached, filter({}), "att");
  assert.deepEqual(pairs, [{ down: 3, up: 3, homes: 396, matches: true }]);
  assert.equal(match, 396);
});

test("an answer with the fastest tiers but not the slower keeps the rest of its homes, at speeds it doesn't give", () => {
  const between = {
    group: "dsl" as const,
    lowLatency: true,
    down: 3,
    up: 3,
    homes: 396,
    fastest: { down: 3, up: 3, homes: 9 },
  };
  const coverage = coverageOf(between, filter({}), "att");
  assert.deepEqual(coverage.unreported, { homes: 387, matches: null });
  assert.deepEqual([coverage.match, coverage.miss, coverage.open], [9, 0, 387]);
  const any = coverageOf(between, filter({ down: 1, up: 0 }), "att");
  assert.deepEqual(any.unreported, { homes: 387, matches: true });
  assert.deepEqual([any.match, any.miss, any.open], [396, 0, 0]);
  assert.equal(
    coverageOf(dsl, filter({}), "att").unreported,
    null,
    "an answer with the slower pairs has none",
  );
});

test("a filter that names providers counts only theirs, as the map does", () => {
  const named = filter({ isps: ["spectrum"] });
  const left = coverageOf(dsl, named, "att");
  assert.deepEqual(
    left.pairs.map((p) => p.matches),
    [false, false, false, false],
  );
  assert.deepEqual([left.match, left.miss], [0, 396]);
  assert.equal(coverageOf(dsl, named, "spectrum").match, 9);
});
