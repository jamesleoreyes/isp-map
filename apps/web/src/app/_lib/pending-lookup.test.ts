import assert from "node:assert/strict";
import { test } from "node:test";
import { pendingLookup } from "./pending-lookup.ts";

test("a newer lookup, or calling it off, aborts the one under way", () => {
  const lookup = pendingLookup();
  const first = lookup.start();
  const second = lookup.start();
  assert.equal(first.aborted, true, "a second click overtakes the first");
  assert.equal(second.aborted, false);
  lookup.callOff();
  assert.equal(second.aborted, true, "a pick or close overtakes it too");
  assert.doesNotThrow(() => lookup.callOff(), "with nothing under way");
});
