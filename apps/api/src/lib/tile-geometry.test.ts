import assert from "node:assert/strict";
import { test } from "node:test";
import { latLngToCell } from "h3-js";
import { cellRing, cellsForTile, EXTENT, tileBounds } from "./tile-geometry.ts";

test("a tile's bounds follow the web map's tiling", () => {
  const world = tileBounds(0, 0, 0);
  assert.equal(world.west, -180);
  assert.equal(world.east, 180);
  assert.ok(Math.abs(world.north - 85.0511) < 1e-3);
});

test("a zoom-3 tile keeps the cells along its bottom edge, where great circles bow", () => {
  // The tile over most of the lower 48 at zoom 3.
  const [z, x, y] = [3, 1, 3];
  const b = tileBounds(z, x, y);
  const cells = new Set(cellsForTile(z, x, y, 3));
  const midLon = (b.west + b.east) / 2;
  for (const lat of [b.south + 0.3, (b.south + b.north) / 2, b.north - 0.3]) {
    assert.ok(cells.has(latLngToCell(lat, midLon, 3)), `lat ${lat}`);
  }
});

test("a cell's ring is closed, wound as an outer ring, and inside its tile", () => {
  const [lat, lng] = [41.82, -71.41];
  const cell = latLngToCell(lat, lng, 8);
  // The zoom-12 tile over that point.
  const rad = (lat * Math.PI) / 180;
  const x = Math.floor(((lng + 180) / 360) * 4096);
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 4096,
  );
  const ring = cellRing(cell, 12, x, y);
  assert.deepEqual(ring[0], ring.at(-1));
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1 = 0, y1 = 0] = ring[i] ?? [];
    const [x2 = 0, y2 = 0] = ring[i + 1] ?? [];
    area += x1 * y2 - x2 * y1;
  }
  assert.ok(area > 0, "clockwise, with y growing down");
  for (const [px = 0, py = 0] of ring) {
    assert.ok(
      px > -EXTENT && px < 2 * EXTENT && py > -EXTENT && py < 2 * EXTENT,
    );
  }
});
