import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inViewOf, NOTHING_IN_VIEW } from "./in-view.ts";
import type { HoveredCell } from "./use-cell-hover.ts";

const cell = (h3: string, homes: number, matched: number): HoveredCell => ({
  h3,
  homes,
  matched,
  share: Math.round((100 * matched) / homes),
  best: 3,
});

describe("inViewOf", () => {
  it("sums the homes in view, and those that match", () => {
    assert.deepEqual(inViewOf([cell("a", 100, 40), cell("b", 50, 10)]), {
      matches: "some",
      homes: 150,
      matched: 50,
    });
  });

  it("counts a cell drawn from two tiles once", () => {
    const shared = cell("a", 100, 40);
    assert.equal(
      inViewOf([shared, { ...shared }, cell("b", 50, 10)]).homes,
      150,
    );
  });

  it("says none match when cells are in view without a match", () => {
    assert.equal(inViewOf([cell("a", 100, 0)]).matches, "none");
  });

  it("knows nothing with no cell in view", () => {
    assert.deepEqual(inViewOf([]), NOTHING_IN_VIEW);
    assert.deepEqual(inViewOf([null]), NOTHING_IN_VIEW);
  });
});
