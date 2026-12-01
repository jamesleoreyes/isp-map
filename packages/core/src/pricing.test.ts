import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, type Filter } from "./filter.ts";
import {
  cheapest,
  type LabeledPlan,
  type ProviderPrices,
  planMeets,
  quotedPlan,
} from "./pricing.ts";

const plan = (
  name: string,
  group: LabeledPlan["group"],
  down: number,
  up: number,
  monthly: number,
): LabeledPlan => ({ name, group, down, up, monthly });

const PRICES: ProviderPrices = {
  ispId: 1,
  source: "https://example.com/broadband-facts",
  checked: "2026-11-30",
  plans: [
    plan("Fiber 300", "fiber", 300, 300, 55),
    plan("Fiber 1 Gig", "fiber", 1000, 1000, 80),
    plan("DSL 25", "dsl", 25, 3, 45),
  ],
};

test("a plan meets a filter by its group and its speeds' tiers", () => {
  const gig: Filter = { ...DEFAULT_FILTER, down: 5, up: 4 };
  assert.equal(planMeets(plan("A", "fiber", 1000, 1000, 80), gig), true);
  assert.equal(planMeets(plan("B", "fiber", 940, 880, 70), gig), false);
  assert.equal(planMeets(plan("C", "cable", 1000, 35, 70), gig), false);
  assert.equal(planMeets(plan("D", "dsl", 25, 3, 45), DEFAULT_FILTER), false);
  const geo = plan("E", "geoSatellite", 100, 5, 50);
  const anySpeed: Filter = {
    ...DEFAULT_FILTER,
    tech: ["satellite"],
    down: 1,
    up: 0,
  };
  assert.equal(planMeets(geo, anySpeed), true);
  assert.equal(planMeets(geo, { ...anySpeed, lowLatency: true }), false);
});

test("a price is quoted from the cheapest plan that meets the filter", () => {
  assert.deepEqual(quotedPlan(PRICES, DEFAULT_FILTER, ["fiber"]), {
    plan: PRICES.plans[0],
    meets: true,
  });
  const gig: Filter = { ...DEFAULT_FILTER, down: 5, up: 4 };
  assert.equal(quotedPlan(PRICES, gig, ["fiber"])?.plan.name, "Fiber 1 Gig");
});

test("with no plan meeting the filter, the cheapest one is quoted, and says so", () => {
  assert.deepEqual(quotedPlan(PRICES, DEFAULT_FILTER, ["dsl"]), {
    plan: PRICES.plans[2],
    meets: false,
  });
  assert.equal(quotedPlan(PRICES, DEFAULT_FILTER, ["cable"]), null);
  assert.equal(cheapest([]), null);
});
