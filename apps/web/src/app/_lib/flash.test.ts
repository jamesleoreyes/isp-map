import assert from "node:assert/strict";
import { test } from "node:test";
import { FLASH_MS, flashAt } from "./flash.ts";

test("a flash rises quickly, holds, then fades back to nothing", () => {
  assert.equal(flashAt(0), 0);
  assert.ok(
    flashAt(90) > 0.8,
    "most of the way up by halfway through its rise",
  );
  assert.equal(flashAt(180), 1);
  assert.equal(flashAt(600), 1);
  const fading = [800, 1000, 1200, 1400, 1550].map(flashAt);
  assert.deepEqual(
    fading,
    [...fading].sort((a, b) => b - a),
    "it only dims as it fades",
  );
  assert.ok(fading.every((x) => x > 0 && x < 1));
  assert.equal(flashAt(FLASH_MS), 0);
  assert.equal(FLASH_MS, 1600);
});
