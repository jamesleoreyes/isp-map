import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import { offsetFor } from "./camera.ts";
import { type Box, coverOf, largestOf, roomsOf } from "./cover.ts";
import { fitPlaces, type Shape } from "./fit-places.ts";

const WIDTH = 1440;
const HEIGHT = 900;

// A wide screen's cards: the search card, the legend, and a panel on the right.
const ROOMS = roomsOf(
  [
    { left: 0, top: 0, right: 504, bottom: 400 },
    { left: 0, top: 700, right: 376, bottom: 900 },
    { left: 900, top: 0, right: WIDTH, bottom: HEIGHT },
  ],
  WIDTH,
  HEIGHT,
);

/**
 * A map whose screen is its coordinates, which records the moves asked of
 * it, and whose fit of any box comes to `fitZoom`.
 */
function fakeMap(zoom: number, fitZoom: number, pitch = 0) {
  const moves: { kind: string; args: unknown[] }[] = [];
  const fits: { bearing: number; pitch: number }[] = [];
  const map = {
    getContainer: () => ({ clientWidth: WIDTH, clientHeight: HEIGHT }),
    project: ([x, y]: [number, number]) => ({ x, y }),
    getZoom: () => zoom,
    getBearing: () => 20,
    getPitch: () => pitch,
    cameraForBounds: (
      _bounds: unknown,
      options: { bearing: number; pitch: number },
    ) => {
      fits.push(options);
      return { center: { lng: 700, lat: 300 }, zoom: fitZoom };
    },
    panBy: (...args: unknown[]) => moves.push({ kind: "pan", args }),
    easeTo: (...args: unknown[]) => moves.push({ kind: "ease", args }),
  };
  return { map: map as unknown as MapRef, moves, fits };
}

/** An address, a point with no outline. */
const at = (x: number, y: number): Shape => ({
  point: { lng: x, lat: y },
  boundary: null,
});

describe("fitPlaces", () => {
  it("holds still while each place is in the clear, even in rooms apart", () => {
    const { map, moves } = fakeMap(10, 8);
    // One beside the search card, one in the band under it.
    fitPlaces(map, [at(700, 200), at(200, 550)], ROOMS);
    assert.deepEqual(moves, []);
  });

  it("pans by the least that shows them all, when one is hidden", () => {
    const { map, moves } = fakeMap(10, 8);
    // The second is under the panel; both fit in the strip beside it.
    fitPlaces(map, [at(700, 200), at(950, 300)], ROOMS);
    assert.equal(moves.length, 1);
    const [move] = moves;
    assert.equal(move?.kind, "pan");
    // Its badge's right edge, at 965, comes back to 892.
    assert.deepEqual(move?.args[0], [73, 0]);
    assert.equal(move?.args[2], undefined);
  });

  it("zooms out around the room's middle when they can't all fit, as the site's own move", () => {
    const { map, moves } = fakeMap(10, 8);
    fitPlaces(map, [at(100, 550), at(1400, 100)], ROOMS);
    assert.equal(moves.length, 1);
    const [move] = moves;
    assert.equal(move?.kind, "ease");
    const [options, eventData] = move?.args ?? [];
    const room = largestOf(ROOMS) as Box;
    assert.deepEqual(options, {
      center: { lng: 700, lat: 300 },
      zoom: 8,
      offset: offsetFor(coverOf(room, WIDTH, HEIGHT)),
      duration: 500,
      easing: (options as { easing: unknown }).easing,
    });
    assert.equal(eventData, undefined);
  });

  it("fits the bounds at the tilt and bearing the camera will keep", () => {
    const { map, fits } = fakeMap(10, 8, 55);
    fitPlaces(map, [at(100, 550), at(1400, 100)], ROOMS);
    assert.equal(fits[0]?.pitch, 55);
    assert.equal(fits[0]?.bearing, 20);
  });

  it("never zooms in to fit", () => {
    const { map, moves } = fakeMap(10, 12);
    fitPlaces(map, [at(100, 550), at(1400, 100)], ROOMS);
    const [options] = moves[0]?.args ?? [];
    assert.equal((options as { zoom: number }).zoom, 10);
  });

  it("keeps a hexagon's outline in view, not only its middle", () => {
    const { map, moves } = fakeMap(10, 8);
    const hexagon: Shape = {
      point: { lng: 860, lat: 450 },
      boundary: [
        [820, 450],
        [880, 420],
        [940, 450],
        [880, 480],
      ],
    };
    fitPlaces(map, [hexagon], ROOMS);
    assert.deepEqual(moves[0]?.args[0], [48, 0]);
  });
});
