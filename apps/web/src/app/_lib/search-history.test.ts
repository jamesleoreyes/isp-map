import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type BoxChange,
  keepSearch,
  ownAfter,
  SEARCHES_MAX,
} from "./search-history.ts";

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

describe("ownAfter", () => {
  const name = "123 Main Street";
  const typed = (before: string, after: string): BoxChange => ({
    before,
    after,
    typed: true,
    picked: name,
  });

  it("leaves an edited place's name Mapbox's", () => {
    assert.equal(ownAfter(false, typed(name, "125 Main Street")), false);
    assert.equal(ownAfter(false, typed(name, `${name} apt 2`)), false);
    assert.equal(ownAfter(false, typed(name, "23 Main Street")), false);
  });

  it("makes the box the visitor's once it's emptied or typed over", () => {
    assert.equal(ownAfter(false, typed(name, "")), true);
    assert.equal(ownAfter(false, typed(name, "d")), true);
    assert.equal(ownAfter(false, typed(name, "durham")), true, "pasted over");
    assert.equal(ownAfter(true, typed("d", "du")), true);
  });

  it("reads typing over it that begins as it did as an edit", () => {
    assert.equal(ownAfter(false, typed(name, "1")), false);
  });

  it("makes the place's name Mapbox's again however it's back", () => {
    const back = { ...typed("durh", name), typed: false };
    assert.equal(
      ownAfter(true, back),
      false,
      "written back as its list closes",
    );
    assert.equal(ownAfter(true, typed("123 Main Stree", name)), false);
  });

  it("leaves other text the box writes as it was", () => {
    const earlier = { ...typed("", "raleigh"), typed: false };
    assert.equal(ownAfter(true, earlier), true, "an earlier search");
    const another = { ...typed("dur", "Durham"), typed: false };
    assert.equal(ownAfter(false, another), false, "the next place picked");
  });
});
