import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import { clearPan, clearPlace, isClear, leastPan } from "./clear-pan.ts";
import { type Box, roomsOf } from "./cover.ts";

/** A map whose screen is its coordinates, which records the pans asked of it. */
function fakeMap(width: number, height: number) {
  const pans: unknown[][] = [];
  const map = {
    getContainer: () => ({ clientWidth: width, clientHeight: height }),
    project: ([x, y]: [number, number]) => ({ x, y }),
    panBy: (...args: unknown[]) => pans.push(args),
  };
  return { map: map as unknown as MapRef, pans };
}

/** A hexagon's corners, 30 out from its middle. */
const hexagon = (x: number, y: number): [number, number][] => [
  [x - 30, y],
  [x + 30, y],
  [x, y - 30],
  [x, y + 30],
];

describe("clearPan", () => {
  const room = { left: 100, top: 100, right: 500, bottom: 400 };

  it("leaves a box inside the room where it is", () => {
    const box = { left: 200, top: 200, right: 300, bottom: 300 };
    assert.deepEqual(clearPan(box, room), [0, 0]);
  });

  it("moves a box past an edge by just enough", () => {
    const box = { left: 450, top: 50, right: 550, bottom: 150 };
    assert.deepEqual(clearPan(box, room), [-50, 50]);
  });

  it("puts a box longer than the room on its middle", () => {
    const box = { left: 0, top: 200, right: 800, bottom: 300 };
    assert.deepEqual(clearPan(box, room), [-100, 0]);
  });

  it("counts less than a pixel as no shift at all", () => {
    const box = { left: 99.6, top: 200, right: 199.6, bottom: 400.4 };
    const [dx, dy] = clearPan(box, room);
    assert.ok(Object.is(dx, 0) && Object.is(dy, 0));
  });
});

describe("leastPan", () => {
  // The band under a card at the top left, and the strip beside it.
  const rooms = roomsOf(
    [{ left: 0, top: 0, right: 500, bottom: 400 }],
    1000,
    800,
  );

  it("goes to the nearest room the box fits in", () => {
    // Just under the card's corner: down into the band, not across to the strip.
    const box = { left: 300, top: 380, right: 360, bottom: 440 };
    assert.deepEqual(leastPan(box, rooms), [0, 28]);
    assert.equal(isClear(box, rooms), false);
  });

  it("is none for a box too big for any room", () => {
    const box = { left: 0, top: 0, right: 1000, bottom: 800 };
    assert.equal(leastPan(box, rooms), null);
  });
});

describe("clearPlace", () => {
  it("leaves the map be for a hexagon in the clear, even under a short panel", () => {
    const { map, pans } = fakeMap(1440, 900);
    // A panel on the right that stops short of the foot.
    const cards: Box[] = [
      { left: 0, top: 0, right: 504, bottom: 400 },
      { left: 680, top: 0, right: 1440, bottom: 546 },
    ];
    clearPlace(map, hexagon(1000, 800), roomsOf(cards, 1440, 900));
    assert.equal(pans.length, 0);
    clearPlace(map, hexagon(1000, 300), roomsOf(cards, 1440, 900));
    assert.equal(pans.length, 1);
  });

  it("pans a hidden hexagon by the least that shows it, as the site's own move", () => {
    const { map, pans } = fakeMap(1440, 900);
    const cards: Box[] = [{ left: 900, top: 0, right: 1440, bottom: 900 }];
    clearPlace(map, hexagon(900, 450), roomsOf(cards, 1440, 900));
    // Its right corner, at 930, comes back to 892: what's on the map moves
    // left, so the camera moves right.
    assert.equal(pans.length, 1);
    const [offset, options, eventData] = pans[0] ?? [];
    assert.deepEqual(offset, [38, 0]);
    assert.equal((options as { duration: number }).duration, 300);
    assert.equal(eventData, undefined);
  });

  it("on a phone, moves a hexagon only if a corner is under a card or off the screen", () => {
    const { map, pans } = fakeMap(390, 844);
    // The search card at the top, the sheet over the foot.
    const rooms = [{ left: 0, top: 132, right: 390, bottom: 464 }];
    clearPlace(map, hexagon(195, 300), rooms);
    assert.equal(pans.length, 0);
    // Its middle is in view, but its foot is under the sheet.
    clearPlace(map, hexagon(195, 440), rooms);
    assert.deepEqual(pans.at(-1)?.[0], [0, 14]);
    // Off the side of the screen.
    clearPlace(map, hexagon(380, 300), rooms);
    assert.deepEqual(pans.at(-1)?.[0], [28, 0]);
  });
});
