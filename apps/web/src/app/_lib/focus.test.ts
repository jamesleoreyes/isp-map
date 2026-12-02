import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NO_SHARE, outsideOf, sameFocus, shareBand } from "./focus.ts";

describe("shareBand", () => {
  it("splits the ramp into fifths, from 1%", () => {
    assert.deepEqual(shareBand(0), { by: "share", from: 1, to: 20 });
    assert.deepEqual(shareBand(0.5), { by: "share", from: 41, to: 60 });
    assert.deepEqual(shareBand(0.999), { by: "share", from: 81, to: 100 });
  });

  it("keeps a pointer just past either end on the ramp", () => {
    assert.deepEqual(shareBand(-0.1), shareBand(0));
    assert.deepEqual(shareBand(1), shareBand(0.99));
  });
});

describe("outsideOf", () => {
  it("leaves out the shares outside a band, and the hexagons with no match", () => {
    assert.deepEqual(outsideOf({ by: "share", from: 41, to: 60 }), [
      "any",
      ["==", ["get", "m"], 0],
      ["<", ["get", "s"], 41],
      [">", ["get", "s"], 60],
    ]);
  });

  it("puts a match whose share rounds to 0% in the first band, as the map colors it", () => {
    assert.deepEqual(outsideOf(shareBand(0)), [
      "any",
      ["==", ["get", "m"], 0],
      ["<", ["get", "s"], 0],
      [">", ["get", "s"], 20],
    ]);
  });

  it("picks out None by its matching homes, not its rounded share", () => {
    assert.deepEqual(outsideOf(NO_SHARE), ["!=", ["get", "m"], 0]);
  });

  it("leaves out every other tier, or every tier at the filter's or above", () => {
    assert.deepEqual(outsideOf({ by: "tier", tier: 4 }), [
      "!=",
      ["get", "b"],
      4,
    ]);
    assert.deepEqual(outsideOf({ by: "under", tier: 3 }), [
      ">=",
      ["get", "b"],
      3,
    ]);
  });
});

describe("sameFocus", () => {
  it("tells foci apart by what they pick out", () => {
    assert.ok(sameFocus(shareBand(0.1), shareBand(0.15)));
    assert.ok(!sameFocus(shareBand(0.1), shareBand(0.3)));
    assert.ok(sameFocus(null, null));
    assert.ok(!sameFocus(null, shareBand(0)));
  });
});
