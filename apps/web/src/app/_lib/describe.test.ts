import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER } from "@isp-map/core";
import { describeFilter, filterSummary, ispsPhrase } from "./describe.ts";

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
