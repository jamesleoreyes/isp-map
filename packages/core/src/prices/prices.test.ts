import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUPS } from "../tech.ts";
import { PRICES } from "./index.ts";

test("each provider is priced once, from an https label, on a real day", () => {
  const ids = PRICES.map((prices) => prices.ispId);
  assert.equal(new Set(ids).size, ids.length);
  for (const prices of PRICES) {
    assert.match(prices.source, /^https:\/\//, String(prices.ispId));
    assert.match(prices.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(prices.plans.length > 0, String(prices.ispId));
  }
});

test("every plan has a technology, speeds and a price that make sense", () => {
  for (const { ispId, plans } of PRICES) {
    for (const plan of plans) {
      const where = `${ispId} ${plan.name}`;
      assert.ok((GROUPS as readonly string[]).includes(plan.group), where);
      assert.ok(plan.down > 0 && plan.up > 0, where);
      assert.ok(plan.monthly > 0 && plan.monthly < 1000, where);
      if (plan.upTo !== undefined) assert.ok(plan.upTo > plan.monthly, where);
      if (plan.intro) {
        assert.ok(plan.intro.months > 0, where);
        assert.ok(plan.intro.after > plan.monthly, where);
      }
    }
  }
});
