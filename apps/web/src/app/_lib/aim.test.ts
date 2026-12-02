import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aimSpot, sameCell, sameSpot, withLegend } from "./aim.ts";
import type { Cover } from "./camera.ts";
import type { HoveredCell } from "./use-cell-hover.ts";

const OPEN: Cover = { top: 0, right: 0, bottom: 0, left: 0 };

// A phone's map, under the search card, with no sheet up.
const PHONE: Cover = { top: 132, right: 0, bottom: 0, left: 0 };

describe("withLegend", () => {
  it("keeps clear of the legend across the foot", () => {
    assert.deepEqual(withLegend(PHONE, 640, 812), { ...PHONE, bottom: 172 });
  });

  it("leaves a sheet that covers more as it is", () => {
    const sheet = { ...PHONE, bottom: 365 };
    assert.deepEqual(withLegend(sheet, 640, 812), sheet);
  });

  it("covers nothing more for a legend below the map", () => {
    assert.deepEqual(withLegend(PHONE, 900, 812), PHONE);
  });
});

describe("aimSpot", () => {
  it("aims at the middle of the map with nothing over it", () => {
    assert.deepEqual(aimSpot(1440, 900, OPEN), { x: 720, y: 450 });
  });

  it("aims between the search card and the legend on a phone", () => {
    const cover = withLegend(PHONE, 640, 812);
    assert.deepEqual(aimSpot(375, 812, cover), { x: 188, y: 386 });
  });

  it("aims between the search card and the side panel on a wide screen", () => {
    const cover = { top: 0, right: 408, bottom: 0, left: 504 };
    assert.deepEqual(aimSpot(1440, 900, cover), { x: 768, y: 450 });
  });

  it("aims at nothing when the cards leave too little of the map", () => {
    assert.equal(aimSpot(375, 812, { ...PHONE, bottom: 670 }), null);
    assert.equal(aimSpot(375, 812, { ...OPEN, left: 360 }), null);
  });
});

describe("sameSpot", () => {
  it("tells spots apart by their pixels", () => {
    assert.equal(sameSpot({ x: 1, y: 2 }, { x: 1, y: 2 }), true);
    assert.equal(sameSpot({ x: 1, y: 2 }, { x: 2, y: 2 }), false);
    assert.equal(sameSpot(null, { x: 1, y: 2 }), false);
    assert.equal(sameSpot(null, null), true);
  });
});

describe("sameCell", () => {
  const cell: HoveredCell = {
    h3: "882a100d2bfffff",
    homes: 422,
    matched: 160,
    share: 38,
    best: 3,
  };

  it("hears a hexagon read again as the same", () => {
    assert.equal(sameCell(cell, { ...cell }), true);
    assert.equal(sameCell(null, null), true);
  });

  it("hears another hexagon, or the same one under a new filter, as new", () => {
    assert.equal(sameCell(cell, { ...cell, h3: "882a100d2dfffff" }), false);
    assert.equal(sameCell(cell, { ...cell, matched: 422, share: 100 }), false);
    assert.equal(sameCell(cell, { ...cell, best: 4 }), false);
    assert.equal(sameCell(cell, null), false);
  });
});
