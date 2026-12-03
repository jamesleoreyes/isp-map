import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type SideRoom, sideWidth } from "./side-width.ts";

const pick = (roomy: boolean): SideRoom => ({
  open: true,
  comparing: false,
  count: 0,
  roomy,
});
const comparing = (roomy: boolean, count: number): SideRoom => ({
  open: true,
  comparing: true,
  count,
  roomy,
});

describe("sideWidth", () => {
  it("is none while the panel is closed", () => {
    assert.equal(sideWidth({ ...pick(true), open: false }), 0);
    assert.equal(sideWidth({ ...comparing(false, 2), open: false }), 0);
  });

  it("keeps its width as comparing starts, with room for places side by side or without", () => {
    assert.equal(sideWidth(comparing(true, 0)), sideWidth(pick(true)));
    assert.equal(sideWidth(comparing(true, 1)), sideWidth(pick(true)));
    assert.equal(sideWidth(comparing(false, 1)), sideWidth(pick(false)));
  });

  it("is a panel's width without room, however many are compared", () => {
    for (const count of [0, 1, 2, 3]) {
      assert.equal(sideWidth(comparing(false, count)), 24);
    }
  });

  it("grows a column as each place joins, the slot after them until there are three", () => {
    assert.equal(sideWidth(pick(true)), 27.875);
    assert.equal(sideWidth(comparing(true, 2)), 51.875);
    assert.equal(sideWidth(comparing(true, 3)), 72);
  });
});
