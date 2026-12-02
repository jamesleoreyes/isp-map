import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inViewOf, NOTHING_IN_VIEW } from "./in-view.ts";
import type { HoveredCell } from "./use-cell-hover.ts";

const cell = (
  h3: string,
  homes: number,
  matched: number,
  best = 3,
): HoveredCell => ({
  h3,
  homes,
  matched,
  share: Math.round((100 * matched) / homes),
  best,
});

describe("inViewOf", () => {
  it("sums the homes in view, and those that match", () => {
    assert.deepEqual(inViewOf([cell("a", 100, 40), cell("b", 50, 10)]), {
      matches: "some",
      homes: 150,
      matched: 50,
      cells: 2,
      same: { share: null, best: 3 },
    });
  });

  it("counts a cell drawn from two tiles once", () => {
    const shared = cell("a", 100, 40);
    const inView = inViewOf([shared, { ...shared }, cell("b", 50, 10)]);
    assert.equal(inView.homes, 150);
    assert.equal(inView.cells, 2);
  });

  it("says none match when cells are in view without a match", () => {
    assert.equal(inViewOf([cell("a", 100, 0)]).matches, "none");
  });

  it("knows nothing with no cell in view", () => {
    assert.deepEqual(inViewOf([]), NOTHING_IN_VIEW);
    assert.deepEqual(inViewOf([null]), NOTHING_IN_VIEW);
  });

  it("says what every cell in view shows while they all show the same", () => {
    const all = inViewOf([cell("a", 100, 100, 4), cell("b", 50, 50, 4)]);
    assert.deepEqual(all.same, { share: 100, best: 4 });
    const some = inViewOf([cell("a", 100, 40), cell("b", 50, 20)]);
    assert.deepEqual(some.same, { share: 40, best: 3 });
  });

  it("says nothing is the same once two cells differ", () => {
    const inView = inViewOf([
      cell("a", 100, 100, 4),
      cell("b", 50, 50, 4),
      cell("c", 80, 40, 2),
    ]);
    assert.deepEqual(inView.same, { share: null, best: null });
  });

  it("sets a cell without a match apart, whatever its share", () => {
    // Both round to 0%, but only the one with a match is colored.
    const inView = inViewOf([cell("a", 1000, 1), cell("b", 1000, 0)]);
    assert.equal(inView.same.share, null);
    assert.equal(inViewOf([cell("a", 1000, 1)]).same.share, 0);
    assert.equal(inViewOf([cell("a", 100, 0)]).same.share, null);
  });
});
