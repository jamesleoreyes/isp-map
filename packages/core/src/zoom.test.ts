import assert from "node:assert/strict";
import { test } from "node:test";
import { resolutionForZoom } from "./zoom.ts";

test("each zoom draws at its resolution", () => {
  const table: [zoom: number, resolution: number][] = [
    [0, 3],
    [3, 3],
    [3.9, 3],
    [4, 4],
    [5, 4],
    [6, 5],
    [7, 5],
    [8, 6],
    [9, 7],
    [10, 8],
    [16, 8],
  ];
  for (const [zoom, resolution] of table) {
    assert.equal(resolutionForZoom(zoom), resolution, `zoom ${zoom}`);
  }
});
