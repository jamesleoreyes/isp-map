import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, TECH_CHOICES } from "@isp-map/core";
import {
  describeBest,
  describeFilter,
  filterSummary,
  ispsPhrase,
  panelPhrase,
  shortOfFilter,
} from "./describe.ts";

test("picked providers read as a list, shortened after three", () => {
  assert.equal(ispsPhrase([]), "");
  assert.equal(ispsPhrase(["Spectrum"]), "Spectrum");
  assert.equal(ispsPhrase(["Spectrum", "AT&T"]), "Spectrum or AT&T");
  assert.equal(
    ispsPhrase(["Spectrum", "AT&T", "Verizon"]),
    "Spectrum, AT&T or Verizon",
  );
  assert.equal(
    ispsPhrase(["Spectrum", "AT&T", "Verizon", "Lumos", "Ting"]),
    "Spectrum, AT&T or 3 more",
  );
});

test("the legend and the phone's filter button name the picked providers", () => {
  const filter = { ...DEFAULT_FILTER, tech: ["fiber" as const] };
  assert.equal(
    describeFilter(filter, ["Spectrum", "AT&T"]),
    "Homes that can get 100/20+ over fiber from Spectrum or AT&T",
  );
  assert.equal(
    filterSummary(filter, ["Spectrum", "AT&T", "Verizon"]),
    "100/20+ · fiber · Spectrum +2",
  );
  assert.equal(filterSummary(filter), "100/20+ · fiber");
});

test("a panel names the technologies only when they aren't the usual ones", () => {
  assert.equal(panelPhrase({ ...DEFAULT_FILTER }), "can get 100/20+");
  assert.equal(
    panelPhrase({ ...DEFAULT_FILTER, tech: ["fiber"], lowLatency: true }, [
      "AT&T",
    ]),
    "can get 100/20+ over fiber from AT&T with low latency",
  );
});

test("every technology picked goes unnamed, since any connection counts", () => {
  const all = {
    ...DEFAULT_FILTER,
    tech: [...TECH_CHOICES],
    down: 1,
    up: 0,
    lowLatency: true,
  };
  assert.equal(panelPhrase(all), "can get any speed with low latency");
  assert.equal(
    describeFilter(all),
    "Homes that can get any speed with low latency",
  );
  assert.equal(describeBest(all), "The fastest download with low latency");
  assert.equal(filterSummary(all), "any speed · low latency");
});

test("the heading over left-out providers says what they lack when it's one thing", () => {
  const at = (down: number, up: number) => ({ ...DEFAULT_FILTER, down, up });
  const speed = new Set(["speed"] as const);
  assert.equal(shortOfFilter(at(3, 3), speed, null), "Below 100/20 here");
  assert.equal(shortOfFilter(at(6, 5), speed, null), "Below 2 Gig/500 here");
  assert.equal(shortOfFilter(at(5, 0), speed, null), "Below 1 Gig here");
  assert.equal(shortOfFilter(at(4, 0), speed, null), "Below 250 Mbps here");
  assert.equal(shortOfFilter(at(1, 3), speed, null), "Under 20 Mbps up here");
  assert.equal(
    shortOfFilter(at(1, 0), speed, null),
    "Don't match your filters",
  );
  const price = new Set(["price"] as const);
  assert.equal(shortOfFilter(at(3, 3), price, 50), "Over $50/mo here");
  const mixed = new Set(["speed", "price"] as const);
  assert.equal(shortOfFilter(at(3, 3), mixed, 50), "Don't match your filters");
  const other = new Set(["other"] as const);
  assert.equal(
    shortOfFilter(at(3, 3), other, null),
    "Don't match your filters",
  );
});
