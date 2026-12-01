import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALL_SLOTS_MASK,
  bestDownTier,
  matchesProfile,
  type Offer,
  packProfile,
  profileFromOffers,
  SATELLITE_SLOTS,
  SLOTS,
  slotMask,
  slotOf,
  slotTiers,
  TERRESTRIAL_SLOT_MASK,
  TERRESTRIAL_SLOTS,
  unpackProfile,
} from "./profile.ts";
import { TECH } from "./tech.ts";

function offer(
  tech: number,
  down: number,
  up: number,
  lowLatency = true,
): Offer {
  return { tech, down, up, lowLatency };
}

test("a profile unpacks to the tiers it was packed from", () => {
  const tiers = SLOTS.map((_, i) => ({ down: (i % 6) + 1, up: i % 6 }));
  assert.deepEqual(unpackProfile(packProfile(tiers)), tiers);
});

test("the widest profile stays an exact integer", () => {
  const all = packProfile(SLOTS.map(() => ({ down: 7, up: 7 })));
  assert.equal(all, 2 ** 48 - 1);
  assert.ok(Number.isSafeInteger(all));
});

test("slot i takes bits 6i to 6i + 5, download first", () => {
  const cableOnly = packProfile([
    { down: 0, up: 0 },
    { down: 5, up: 3 },
  ]);
  assert.equal(cableOnly, (5 + 3 * 8) * 64);
});

test("high-latency DSL and fixed wireless go in slots of their own", () => {
  assert.equal(slotOf(TECH.copper, true), 2);
  assert.equal(slotOf(TECH.copper, false), 6);
  assert.equal(slotOf(TECH.unlicensedWireless, false), 7);
  assert.equal(slotOf(TECH.licensedWireless, true), 3);
  assert.equal(slotOf(TECH.geoSatellite, false), 5);
  assert.equal(slotOf(TECH.fiber, false), 0);
  assert.equal(slotOf(TECH.other, true), null);
  assert.deepEqual(TERRESTRIAL_SLOTS, [0, 1, 2, 3, 6, 7]);
  assert.deepEqual(SATELLITE_SLOTS, [4, 5]);
});

test("the low-latency filter leaves out the high-latency slots", () => {
  assert.equal(slotMask(["dsl"], false), (1 << 2) | (1 << 6));
  assert.equal(slotMask(["dsl"], true), 1 << 2);
  assert.equal(slotMask(["geoSatellite"], true), 0);
  assert.equal(TERRESTRIAL_SLOT_MASK, 0b11001111);
  assert.equal(ALL_SLOTS_MASK, 0b11111111);
});

test("a location's offers make its profile, best tier per slot", () => {
  const profile = profileFromOffers([
    offer(TECH.cable, 1200, 35),
    offer(TECH.cable, 300, 10),
    offer(TECH.licensedWireless, 300, 20),
    offer(TECH.unlicensedWireless, 100, 100, false),
    offer(TECH.geoSatellite, 100, 5, false),
    offer(TECH.other, 50, 50),
  ]);
  assert.deepEqual(slotTiers(profile, 1), { down: 5, up: 3 });
  assert.deepEqual(slotTiers(profile, 3), { down: 4, up: 3 });
  assert.deepEqual(slotTiers(profile, 7), { down: 3, up: 4 });
  assert.deepEqual(slotTiers(profile, 5), { down: 3, up: 2 });
  assert.deepEqual(slotTiers(profile, 0), { down: 0, up: 0 });
});

test("a location with only 'Other' service has the empty profile", () => {
  assert.equal(profileFromOffers([offer(TECH.other, 10, 1)]), 0);
});

test("a filter matches when one slot reaches both tiers", () => {
  const profile = profileFromOffers([
    offer(TECH.cable, 1000, 35),
    offer(TECH.fiber, 300, 300),
  ]);
  const cable = slotMask(["cable"], false);
  assert.equal(matchesProfile(profile, cable, 5, 3), true);
  assert.equal(matchesProfile(profile, cable, 5, 4), false);
  assert.equal(matchesProfile(profile, TERRESTRIAL_SLOT_MASK, 4, 4), true);
  assert.equal(matchesProfile(profile, TERRESTRIAL_SLOT_MASK, 5, 4), false);
});

test("high-latency wireless counts unless the filter asks for low latency", () => {
  const profile = profileFromOffers([
    offer(TECH.unlicensedWireless, 100, 20, false),
  ]);
  assert.equal(
    matchesProfile(profile, slotMask(["fixedWireless"], false), 3, 3),
    true,
  );
  assert.equal(
    matchesProfile(profile, slotMask(["fixedWireless"], true), 3, 3),
    false,
  );
});

test("'any speed' still needs an offer in a counted slot", () => {
  const profile = profileFromOffers([offer(TECH.geoSatellite, 25, 3, false)]);
  assert.equal(matchesProfile(profile, TERRESTRIAL_SLOT_MASK, 0, 0), false);
  assert.equal(matchesProfile(profile, ALL_SLOTS_MASK, 0, 0), true);
  assert.equal(matchesProfile(0, ALL_SLOTS_MASK, 0, 0), false);
});

test("the best download tier honours the upload floor", () => {
  const profile = profileFromOffers([
    offer(TECH.cable, 1000, 35),
    offer(TECH.fiber, 300, 300),
  ]);
  assert.equal(bestDownTier(profile, TERRESTRIAL_SLOT_MASK, 0), 5);
  assert.equal(bestDownTier(profile, TERRESTRIAL_SLOT_MASK, 4), 4);
  assert.equal(bestDownTier(profile, slotMask(["dsl"], false), 0), 0);
});
