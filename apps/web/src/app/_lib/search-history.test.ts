import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keepSearch, SEARCHES_MAX } from "./search-history.ts";

describe("keepSearch", () => {
  it("puts the newest search first", () => {
    assert.deepEqual(keepSearch(["raleigh"], "1 east edenton"), [
      "1 east edenton",
      "raleigh",
    ]);
  });

  it("keeps a search once, whatever its case", () => {
    assert.deepEqual(keepSearch(["Raleigh", "durham"], "raleigh"), [
      "raleigh",
      "durham",
    ]);
  });

  it("keeps no more than SEARCHES_MAX", () => {
    let kept: string[] = [];
    for (let i = 0; i < SEARCHES_MAX + 3; i += 1) {
      kept = keepSearch(kept, `search ${i}`);
    }
    assert.equal(kept.length, SEARCHES_MAX);
    assert.equal(kept[0], `search ${SEARCHES_MAX + 2}`);
  });

  it("keeps nothing for a blank search", () => {
    assert.deepEqual(keepSearch(["raleigh"], "   "), ["raleigh"]);
  });
});
