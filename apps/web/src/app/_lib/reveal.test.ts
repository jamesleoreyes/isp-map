import assert from "node:assert/strict";
import { test } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import { asDrawn, reveal, revealWhole, spotFor } from "./reveal.ts";

test("a pick out from under a panel that stops short of the foot leaves the map be", () => {
  const moves: unknown[] = [];
  const map = {
    getContainer: () => ({ clientWidth: 1440, clientHeight: 900 }),
    project: ([x, y]: [number, number]) => ({ x, y }),
    easeTo: (options: unknown) => moves.push(options),
  } as unknown as MapRef;
  const cover = { top: 0, right: 760, bottom: 0, left: 504, rightReach: 546 };
  reveal(map, { lng: 1000, lat: 800 }, cover);
  assert.equal(moves.length, 0);
  reveal(map, { lng: 1000, lat: 300 }, cover);
  assert.equal(moves.length, 1);
  // Without its reach, the panel covers the map's side top to foot.
  reveal(map, { lng: 1000, lat: 800 }, { ...cover, rightReach: undefined });
  assert.equal(moves.length, 2);
});

test("a hidden pick goes where there's the most room: under a short panel, or beside it", () => {
  const cover = { top: 0, right: 760, bottom: 0, left: 504, rightReach: 533 };
  // 176px beside the panel, 367px under it: under it, in its middle.
  assert.deepEqual(spotFor(cover, 1440, 900), [340, 266.5]);
  // 656px beside it, 547px under it: beside it.
  assert.deepEqual(spotFor(cover, 1920, 1080), [-128, 0]);
  // A panel the map's whole height: beside it.
  assert.deepEqual(
    spotFor({ ...cover, rightReach: undefined }, 1440, 900),
    [-128, 0],
  );
});

test("side by side, the panel covers across to the search card, and as far down as it may grow", () => {
  const panel = {
    offsetWidth: 528,
    getBoundingClientRect: () => ({ bottom: 300 }),
  };
  const container = {
    clientWidth: 1440,
    clientHeight: 900,
    getBoundingClientRect: () => ({ top: 0 }),
    ownerDocument: { querySelector: () => panel },
  };
  const map = { getContainer: () => container } as unknown as MapRef;
  const cover = { top: 0, right: 552, bottom: 0, left: 504 };
  assert.deepEqual(asDrawn(map, cover), { ...cover, rightReach: 324 });
  assert.deepEqual(asDrawn(map, cover, true), {
    ...cover,
    right: 936,
    rightReach: 582,
  });
});

test("a place shown whole moves only if some of it is hidden, a corner under a card or off the screen", () => {
  const moves: unknown[] = [];
  const map = {
    getContainer: () => ({ clientWidth: 390, clientHeight: 844 }),
    project: ([x, y]: [number, number]) => ({ x, y }),
    easeTo: (options: unknown) => moves.push(options),
  } as unknown as MapRef;
  // A phone: the search card at the top, the sheet over the foot.
  const cover = { top: 132, right: 0, bottom: 380, left: 0 };
  const hexagon = (x: number, y: number) => ({
    point: { lng: x, lat: y },
    boundary: [
      [x - 30, y],
      [x + 30, y],
      [x, y - 30],
      [x, y + 30],
    ] as [number, number][],
  });
  revealWhole(map, hexagon(195, 300), cover);
  assert.equal(moves.length, 0);
  // Its middle is in view, but its foot is under the sheet.
  revealWhole(map, hexagon(195, 440), cover);
  assert.equal(moves.length, 1);
  // Off the side of the screen.
  revealWhole(map, hexagon(380, 300), cover);
  assert.equal(moves.length, 2);
});
