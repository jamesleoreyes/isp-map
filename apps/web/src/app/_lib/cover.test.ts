import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { type Box, coverOf, largestOf, roomsOf } from "./cover.ts";

const WIDTH = 1440;
const HEIGHT = 900;

// A wide screen's cards, with their gaps: the search card at the top
// left, the legend at the foot's left, and a panel down the right.
const SEARCH: Box = { left: 0, top: 0, right: 504, bottom: 400 };
const LEGEND: Box = { left: 0, top: 700, right: 376, bottom: 900 };
const panel = (left: number): Box => ({
  left,
  top: 0,
  right: WIDTH,
  bottom: HEIGHT,
});

describe("roomsOf", () => {
  it("is the whole map with no cards over it", () => {
    assert.deepEqual(roomsOf([], WIDTH, HEIGHT), [
      { left: 0, top: 0, right: WIDTH, bottom: HEIGHT },
    ]);
  });

  it("leaves the strip beside a card as tall as the map", () => {
    const card = { left: 0, top: 0, right: 504, bottom: HEIGHT };
    assert.deepEqual(largestOf(roomsOf([card], WIDTH, HEIGHT)), {
      left: 504,
      top: 0,
      right: WIDTH,
      bottom: HEIGHT,
    });
  });

  it("finds both the strip beside the cards and the band between them, the most room either", () => {
    const rooms = roomsOf([SEARCH, LEGEND, panel(900)], WIDTH, HEIGHT);
    const band = { left: 0, top: 400, right: 900, bottom: 700 };
    const strip = { left: 504, top: 0, right: 900, bottom: HEIGHT };
    assert.ok(rooms.some((room) => isDeepStrictEqual(room, band)));
    assert.deepEqual(largestOf(rooms), strip);
    // Three places side by side leave the strip a sliver, and the band more.
    const wider = roomsOf([SEARCH, LEGEND, panel(540)], WIDTH, HEIGHT);
    assert.deepEqual(largestOf(wider), { ...band, right: 540 });
  });

  it("is the whole map when the cards cover all of it", () => {
    const all = { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };
    assert.deepEqual(roomsOf([all], WIDTH, HEIGHT), [all]);
  });

  it("takes in no more than the map, of a card past its edge", () => {
    const beside = {
      left: WIDTH - 12,
      top: 0,
      right: WIDTH + 400,
      bottom: 900,
    };
    assert.deepEqual(largestOf(roomsOf([beside], WIDTH, HEIGHT)), {
      left: 0,
      top: 0,
      right: WIDTH - 12,
      bottom: HEIGHT,
    });
  });
});

describe("coverOf", () => {
  it("is how much of each of the map's edges lies outside a room", () => {
    const room = { left: 504, top: 0, right: 900, bottom: HEIGHT };
    assert.deepEqual(coverOf(room, WIDTH, HEIGHT), {
      top: 0,
      right: 540,
      bottom: 0,
      left: 504,
    });
  });
});
