import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { afterWheel, fromHand } from "./use-moves.ts";

describe("fromHand", () => {
  it("is a move someone made on the map, with the event it came with", () => {
    assert.equal(fromHand(new Event("mousemove")), true);
    assert.equal(fromHand(new Event("wheel")), true);
  });

  it("isn't a resize of the window, nor a move that came with no event", () => {
    assert.equal(fromHand(new Event("resize")), false);
    assert.equal(fromHand(undefined), false);
    assert.equal(fromHand(null), false);
    assert.equal(fromHand({ type: "mousemove" }), false);
  });
});

describe("afterWheel", () => {
  it("is a move begun just after the wheel turned the map", () => {
    assert.equal(afterWheel(1040, 1000), true);
    assert.equal(afterWheel(1000, 1000), true);
  });

  it("isn't a move begun long after, or before, or with no wheel at all", () => {
    assert.equal(afterWheel(1300, 1000), false);
    assert.equal(afterWheel(900, 1000), false);
    assert.equal(afterWheel(1000, Number.NEGATIVE_INFINITY), false);
  });
});
