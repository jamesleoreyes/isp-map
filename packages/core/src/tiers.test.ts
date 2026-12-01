import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSpeed, formatSpeedPair } from "./speed.ts";
import {
  DOWN_THRESHOLDS,
  downTier,
  MAX_DOWN_TIER,
  MAX_UP_TIER,
  tierFloor,
  tierLabel,
  UP_THRESHOLDS,
  upTier,
} from "./tiers.ts";

test("any offer reaches tier 1, even one below the FCC's floor", () => {
  assert.equal(downTier(0), 1);
  assert.equal(downTier(0.2), 1);
  assert.equal(upTier(0.1), 1);
});

test("a speed reaches the tier of every threshold at or below it", () => {
  assert.equal(downTier(24.9), 1);
  assert.equal(downTier(25), 2);
  assert.equal(downTier(100), 3);
  assert.equal(downTier(940), 4);
  assert.equal(downTier(1000), 5);
  assert.equal(downTier(1200), 5);
  assert.equal(downTier(2000), 6);
  assert.equal(downTier(8000), MAX_DOWN_TIER);
  assert.equal(upTier(2.9), 1);
  assert.equal(upTier(3), 2);
  assert.equal(upTier(20), 3);
  assert.equal(upTier(35), 3);
  assert.equal(upTier(100), 4);
  assert.equal(upTier(500), 5);
  assert.equal(upTier(8000), MAX_UP_TIER);
});

test("tiers fit in 3 bits", () => {
  assert.ok(MAX_DOWN_TIER <= 7);
  assert.ok(MAX_UP_TIER <= 7);
});

test("a tier's floor and label come from its threshold", () => {
  assert.equal(tierFloor(DOWN_THRESHOLDS, 0), 0);
  assert.equal(tierFloor(DOWN_THRESHOLDS, 3), 100);
  assert.equal(tierFloor(UP_THRESHOLDS, 3), 20);
  assert.equal(tierLabel(DOWN_THRESHOLDS, 1), "Any");
  assert.equal(tierLabel(DOWN_THRESHOLDS, 3), "100");
  assert.equal(tierLabel(DOWN_THRESHOLDS, 5), "1 Gig");
  assert.equal(tierLabel(DOWN_THRESHOLDS, 6), "2 Gig");
});

test("speeds read as people say them", () => {
  assert.equal(formatSpeed(0.768), "0.8 Mbps");
  assert.equal(formatSpeed(25), "25 Mbps");
  assert.equal(formatSpeed(1000), "1 Gbps");
  assert.equal(formatSpeed(1200), "1.2 Gbps");
  assert.equal(formatSpeedPair(300, 20), "300 / 20 Mbps");
  assert.equal(formatSpeedPair(2000, 2000), "2 Gbps / 2 Gbps");
});
