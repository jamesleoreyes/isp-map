import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { InView } from "./in-view.ts";
import { hoveredText, sameText, shareText } from "./legend-text.ts";
import type { Coloring } from "./map-colors.ts";
import type { HoveredCell } from "./use-cell-hover.ts";

const SHARE: Coloring = { by: "share", minDown: 3 };
const BEST: Coloring = { by: "best", minDown: 1 };

const cell = (homes: number, matched: number, best = 3): HoveredCell => ({
  h3: "882a100d2bfffff",
  homes,
  matched,
  share: Math.round((100 * matched) / homes),
  best,
});

const view = (
  cells: number,
  same: InView["same"],
  matches: InView["matches"] = "some",
): InView => ({ matches, homes: 5000, matched: 5000, cells, same });

describe("shareText", () => {
  it("says all of a hexagon's homes match without a share", () => {
    assert.equal(shareText(422, 422), "All 422 homes here");
    assert.equal(shareText(12_000, 12_000), "All 12,000 homes here");
  });

  it("says some match as a share, then how many of how many", () => {
    assert.equal(shareText(160, 422), "38% here · 160 of 422 homes");
    assert.equal(shareText(1, 2), "50% here · 1 of 2 homes");
  });

  it("says none match without a share", () => {
    assert.equal(shareText(0, 422), "None of 422 homes here");
  });

  it("says 0% and 100% only when it means it", () => {
    assert.equal(shareText(1, 1000), "<1% here · 1 of 1,000 homes");
    assert.equal(shareText(999, 1000), ">99% here · 999 of 1,000 homes");
  });

  it("names one home or two as such", () => {
    assert.equal(shareText(1, 1), "The 1 home here");
    assert.equal(shareText(0, 1), "Not the 1 home here");
    assert.equal(shareText(2, 2), "Both homes here");
    assert.equal(shareText(0, 2), "Neither home here");
  });
});

describe("hoveredText", () => {
  it("says the share where the map colors by it", () => {
    assert.equal(hoveredText(cell(422, 422), SHARE), "All 422 homes here");
    assert.equal(
      hoveredText(cell(422, 160), SHARE),
      "38% here · 160 of 422 homes",
    );
  });

  it("says the best download where the map colors by it", () => {
    assert.equal(
      hoveredText(cell(422, 422, 3), BEST),
      "Up to 100+ Mbps here · 422 homes",
    );
    assert.equal(
      hoveredText(cell(422, 422, 5), BEST),
      "Up to 1 Gig+ here · 422 homes",
    );
    assert.equal(
      hoveredText(cell(1, 1, 1), BEST),
      "Under 25 Mbps here · 1 home",
    );
    assert.equal(
      hoveredText(cell(1, 0, 0), BEST),
      "None of this service here · 1 home",
    );
  });

  it("says a download under the filter's own with its unit", () => {
    assert.equal(
      hoveredText(cell(422, 0, 2), { by: "best", minDown: 3 }),
      "Under 100 Mbps here · 422 homes",
    );
    assert.equal(
      hoveredText(cell(422, 0, 4), { by: "best", minDown: 5 }),
      "Under 1 Gig here · 422 homes",
    );
  });
});

describe("sameText", () => {
  it("says every hexagon in view is 100%, and what would set them apart", () => {
    assert.equal(
      sameText(view(10, { share: 100, best: 3 }), SHARE),
      "Every hexagon in view is 100%. A faster speed or fewer connection types will show where homes differ.",
    );
  });

  it("says over 99% where every hexagon only rounds to 100%", () => {
    // Ten hexagons of 500 homes, 499 of each matching, each at 100%.
    const rounded = { ...view(10, { share: 100, best: 3 }), matched: 4990 };
    assert.equal(
      sameText(rounded, SHARE),
      "Every hexagon in view is over 99%. A faster speed or fewer connection types will show where homes differ.",
    );
  });

  it("says when every hexagon in view is under 1%, and what would set them apart", () => {
    assert.equal(
      sameText(view(10, { share: 0, best: 1 }), SHARE),
      "Every hexagon in view is under 1%. A slower speed or more connection types will show where homes differ.",
    );
  });

  it("says any other share every hexagon in view shows", () => {
    assert.equal(
      sameText(view(24, { share: 40, best: null }), SHARE),
      "Every hexagon in view is 40%.",
    );
  });

  it("says the best download every hexagon in view shows", () => {
    assert.equal(
      sameText(view(10, { share: null, best: 6 }), BEST),
      "Every hexagon in view is up to 2 Gig+. Fewer connection types will show where speeds differ.",
    );
    assert.equal(
      sameText(view(10, { share: null, best: 3 }), BEST),
      "Every hexagon in view is up to 100+ Mbps. Fewer connection types will show where speeds differ.",
    );
    assert.equal(
      sameText(view(10, { share: null, best: 1 }), BEST),
      "Every hexagon in view is under 25 Mbps.",
    );
  });

  it("says nothing while the hexagons in view differ in what the map shows", () => {
    assert.equal(sameText(view(10, { share: null, best: 3 }), SHARE), null);
    assert.equal(sameText(view(10, { share: 100, best: null }), BEST), null);
  });

  it("says nothing with too few hexagons in view to mean much", () => {
    assert.equal(sameText(view(9, { share: 100, best: 3 }), SHARE), null);
  });

  it("leaves a view where none match, or nothing is known, to the legend", () => {
    const none = view(10, { share: null, best: 0 }, "none");
    assert.equal(sameText(none, SHARE), null);
    assert.equal(sameText(none, BEST), null);
    assert.equal(
      sameText(view(10, { share: 100, best: 3 }, "unknown"), SHARE),
      null,
    );
  });

  it("says nothing of a best download the map shows grey", () => {
    assert.equal(
      sameText(view(10, { share: null, best: 2 }), { by: "best", minDown: 3 }),
      null,
    );
  });
});
