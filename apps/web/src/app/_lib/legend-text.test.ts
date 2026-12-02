import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hoveredText, shareText } from "./legend-text.ts";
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
