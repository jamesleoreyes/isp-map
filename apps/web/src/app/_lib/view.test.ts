import assert from "node:assert/strict";
import { test } from "node:test";
import { sameView, snapView } from "./view.ts";

const BOX = { west: -78.731, south: 35.712, east: -78.512, north: 35.897 };

test("a view's box snaps out to its zoom's grid, so small pans ask the same", () => {
  assert.deepEqual(snapView(BOX, 11.6), {
    west: -78.75,
    south: 35.7,
    east: -78.5,
    north: 35.9,
    zoom: 11,
  });
  assert.ok(
    sameView(snapView({ ...BOX, west: -78.74 }, 11.2), snapView(BOX, 11.6)),
  );
  assert.ok(!sameView(snapView(BOX, 8), snapView(BOX, 11.6)));
});

test("a view stays on the map", () => {
  const view = snapView({ ...BOX, west: -200, north: 89 }, 3);
  assert.equal(view.west, -180);
  assert.equal(view.north, 85);
});
