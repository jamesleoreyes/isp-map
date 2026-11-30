import assert from "node:assert/strict";
import { test } from "node:test";
import {
  copyState,
  requestTiles,
  startBuffer,
  swapBuffer,
} from "./coverage-buffer.ts";

test("a new filter loads out of sight, and the copy on show stays until the swap", () => {
  const asked = requestTiles(startBuffer("one"), "two");
  assert.deepEqual(asked, {
    front: "a",
    tiles: { a: "one", b: "two" },
    loading: true,
  });
  assert.equal(copyState(asked, "a"), "front");
  assert.equal(copyState(asked, "b"), "loading");

  const swapped = swapBuffer(asked);
  assert.deepEqual(swapped, {
    front: "b",
    tiles: { a: "one", b: "two" },
    loading: false,
  });
  assert.equal(copyState(swapped, "a"), "idle");
});

test("the copies keep trading places", () => {
  let buffer = startBuffer("one");
  for (const tiles of ["two", "three", "four"]) {
    buffer = swapBuffer(requestTiles(buffer, tiles));
  }
  assert.deepEqual(buffer, {
    front: "b",
    tiles: { a: "three", b: "four" },
    loading: false,
  });
});

test("a filter changed again while loading loads into the same copy", () => {
  const buffer = requestTiles(requestTiles(startBuffer("one"), "two"), "three");
  assert.deepEqual(buffer, {
    front: "a",
    tiles: { a: "one", b: "three" },
    loading: true,
  });
});

test("going back to the filter on show stops loading, and nothing swaps", () => {
  const buffer = requestTiles(requestTiles(startBuffer("one"), "two"), "one");
  assert.equal(buffer.front, "a");
  assert.equal(buffer.loading, false);
  assert.equal(copyState(buffer, "b"), "idle");
  assert.equal(swapBuffer(buffer), buffer);
});

test("asking for the tiles already on show or loading changes nothing", () => {
  const settled = startBuffer("one");
  assert.equal(requestTiles(settled, "one"), settled);
  const loading = requestTiles(settled, "two");
  assert.equal(requestTiles(loading, "two"), loading);
});

test("the hidden copy loads again when its filter comes back", () => {
  const back = swapBuffer(requestTiles(startBuffer("one"), "two"));
  const again = requestTiles(back, "one");
  assert.deepEqual(again, {
    front: "b",
    tiles: { a: "one", b: "two" },
    loading: true,
  });
  assert.equal(swapBuffer(again).front, "a");
});
