import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, type ProviderPrices } from "@isp-map/core";
import { pricedGroups } from "./isp-prices.ts";
import { missOf, quoteFor, quoteText, withinLimit } from "./prices.ts";

const FIBER: ProviderPrices = {
  ispId: 7,
  source: "https://example.com/labels",
  checked: "2026-11-30",
  plans: [
    {
      name: "Fiber 300",
      group: "fiber",
      down: 300,
      up: 300,
      monthly: 55,
      intro: { months: 12, after: 80 },
    },
    { name: "Fiber 25", group: "fiber", down: 25, up: 25, monthly: 30 },
  ],
};

test("a quote is the cheapest plan that meets the filter, with its label", () => {
  const quote = quoteFor(FIBER, DEFAULT_FILTER, ["fiber"]);
  assert.equal(quote?.plan.name, "Fiber 300");
  assert.equal(quote?.source, "https://example.com/labels");
  assert.deepEqual(quote && quoteText(quote), {
    price: "$55/mo",
    terms: "for Fiber 300, then $80/mo after 12 months",
  });
  assert.equal(quoteFor(undefined, DEFAULT_FILTER, ["fiber"]), null);
});

test("a plan priced by area reads as its range", () => {
  const plan = {
    name: "Fiber 1 Gig",
    group: "fiber" as const,
    down: 1000,
    up: 1000,
    monthly: 49,
    upTo: 89.99,
  };
  assert.deepEqual(quoteText({ plan, meets: true, source: "https://x.test" }), {
    price: "$49–$89.99/mo",
    terms: "for Fiber 1 Gig, by area",
  });
});

test("a price limit is met by any plan that meets the filter at it or under", () => {
  assert.equal(withinLimit(FIBER, DEFAULT_FILTER, ["fiber"], 75), true);
  assert.equal(withinLimit(FIBER, DEFAULT_FILTER, ["fiber"], 50), false);
  assert.equal(withinLimit(FIBER, DEFAULT_FILTER, ["fiber"], null), null);
  assert.equal(withinLimit(FIBER, DEFAULT_FILTER, ["cable"], 50), null);
  assert.equal(withinLimit(undefined, DEFAULT_FILTER, ["fiber"], 50), null);
});

test("a provider misses on speed, on price, or on something else", () => {
  assert.equal(missOf(true, true, null), null);
  assert.equal(missOf(true, true, true), null);
  assert.equal(missOf(true, true, false), "price");
  assert.equal(missOf(false, true, null), "speed");
  assert.equal(missOf(false, false, false), "other");
});

test("the picker prices each provider and leaves out those over the limit", () => {
  const groups = [
    {
      value: "others",
      label: "Every provider",
      items: [
        { id: 7, slug: "fiber-co", name: "Fiber Co" },
        { id: 8, slug: "unknown", name: "Unknown", detail: "12 homes in view" },
      ],
    },
  ];
  const prices = new Map([[7, FIBER]]);
  const any = pricedGroups(groups, prices, DEFAULT_FILTER, null);
  assert.deepEqual(
    any[0]?.items.map((item) => item.detail),
    ["from $55/mo", "12 homes in view"],
  );
  const cheap = pricedGroups(groups, prices, DEFAULT_FILTER, 50);
  assert.deepEqual(
    cheap[0]?.items.map((item) => item.slug),
    ["unknown"],
  );
});
