import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type CoverageBuffer,
  copyState,
  type Look,
  requestLook,
  sameLook,
  settleBuffer,
  startBuffer,
  swapBuffer,
} from "./coverage-buffer.ts";

const look = (tiles: string, by: "share" | "best" = "share"): Look => ({
  tiles,
  coloring: { by, minDown: 3 },
});

/** A swap and the end of its fade. */
const swapAndSettle = (buffer: CoverageBuffer) =>
  settleBuffer(swapBuffer(buffer));

test("a new filter loads out of sight, and the copy on show stays until the swap", () => {
  const asked = requestLook(startBuffer(look("one")), look("two"));
  assert.equal(asked.front, "a");
  assert.deepEqual(asked.looks, { a: look("one"), b: look("two") });
  assert.equal(copyState(asked, "a"), "front");
  assert.equal(copyState(asked, "b"), "loading");

  const swapped = swapBuffer(asked);
  assert.equal(swapped.front, "b");
  assert.equal(copyState(swapped, "b"), "entering");
  assert.equal(
    copyState(swapped, "a"),
    "leaving",
    "the old copy stays drawn while the two fade",
  );
  const settled = settleBuffer(swapped);
  assert.equal(copyState(settled, "b"), "front");
  assert.equal(copyState(settled, "a"), "idle");
});

test("the copies keep trading places", () => {
  let buffer = startBuffer(look("one"));
  for (const tiles of ["two", "three", "four"]) {
    buffer = swapAndSettle(requestLook(buffer, look(tiles)));
  }
  assert.equal(buffer.front, "b");
  assert.deepEqual(buffer.looks, { a: look("three"), b: look("four") });
  assert.equal(buffer.loading || buffer.fading, false);
});

test("a new coloring of the same tiles trades copies too, each keeping its own", () => {
  const asked = requestLook(startBuffer(look("one")), look("one", "best"));
  assert.equal(asked.loading, true);
  assert.deepEqual(asked.looks, { a: look("one"), b: look("one", "best") });
  assert.equal(sameLook(look("one"), look("one", "best")), false);
});

test("a filter changed again while loading loads into the same copy", () => {
  const buffer = requestLook(
    requestLook(startBuffer(look("one")), look("two")),
    look("three"),
  );
  assert.equal(buffer.front, "a");
  assert.deepEqual(buffer.looks, { a: look("one"), b: look("three") });
  assert.equal(buffer.loading, true);
});

test("going back to the filter on show stops loading, and nothing swaps", () => {
  const buffer = requestLook(
    requestLook(startBuffer(look("one")), look("two")),
    look("one"),
  );
  assert.equal(buffer.front, "a");
  assert.equal(buffer.loading, false);
  assert.equal(copyState(buffer, "b"), "idle");
  assert.equal(swapBuffer(buffer), buffer);
});

test("asking for the look already on show or loading changes nothing", () => {
  const settled = startBuffer(look("one"));
  assert.equal(requestLook(settled, look("one")), settled);
  const loading = requestLook(settled, look("two"));
  assert.equal(requestLook(loading, look("two")), loading);
});

test("the hidden copy loads again when its filter comes back", () => {
  const back = swapAndSettle(
    requestLook(startBuffer(look("one")), look("two")),
  );
  const again = requestLook(back, look("one"));
  assert.equal(again.front, "b");
  assert.equal(again.loading, true);
  assert.equal(swapBuffer(again).front, "a");
});

test("while the copies fade, the one fading out comes straight back if asked for", () => {
  const fading = swapBuffer(requestLook(startBuffer(look("one")), look("two")));
  const back = requestLook(fading, look("one"));
  assert.equal(back.front, "a");
  assert.equal(back.fading, true, "and fades back in over the other");
  assert.equal(back.loading, false);
});

test("any other look asked for while the copies fade waits until they're done", () => {
  const fading = swapBuffer(requestLook(startBuffer(look("one")), look("two")));
  const waiting = requestLook(fading, look("three"));
  assert.equal(waiting.loading, false);
  assert.deepEqual(waiting.next, look("three"));
  const settled = settleBuffer(waiting);
  assert.equal(settled.fading, false);
  assert.equal(settled.loading, true);
  assert.deepEqual(settled.looks.a, look("three"));
  assert.equal(
    requestLook(waiting, look("two")).next,
    null,
    "asking for the look on show drops the wait",
  );
});

test("turning a fade back drops the look waiting behind it, so the latest wins", () => {
  const fading = swapBuffer(requestLook(startBuffer(look("one")), look("two")));
  const waiting = requestLook(fading, look("three"));
  assert.deepEqual(waiting.next, look("three"));
  const back = requestLook(waiting, look("one"));
  assert.equal(back.front, "a");
  assert.equal(back.next, null);
  const settled = settleBuffer(back);
  assert.equal(settled.loading, false, "nothing loads once the fade ends");
  assert.deepEqual(settled.looks[settled.front], look("one"));
});
