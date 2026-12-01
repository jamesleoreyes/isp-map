import assert from "node:assert/strict";
import { test } from "node:test";
import { formatAt, parseAt, sameView, snapView } from "./view.ts";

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

test("the page's address keeps a view coarse: a town, never a street", () => {
  assert.equal(
    formatAt({ lat: 35.77961, lng: -78.63819, zoom: 9.46 }),
    "35.78,-78.64,9.5",
  );
  assert.equal(
    formatAt({ lat: 35.77961, lng: -78.63819, zoom: 15.8 }),
    "35.78,-78.64,12",
  );
  assert.deepEqual(parseAt("35.78,-78.64,9.5"), {
    lat: 35.78,
    lng: -78.64,
    zoom: 9.5,
  });
});

test("a view the page's address can't use is read as none", () => {
  for (const text of [
    null,
    "",
    "35.78,-78.64",
    "a,b,c",
    "95,0,4",
    "0,190,4",
    "0,0,40",
  ]) {
    assert.equal(parseAt(text), null, String(text));
  }
});
