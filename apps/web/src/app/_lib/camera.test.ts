import assert from "node:assert/strict";
import { test } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import {
  middleOfView,
  offsetFor,
  showCountry,
  showPoint,
  ZOOM_LIMITS,
  zoomAt,
  zoomStep,
} from "./camera.ts";

/** A map that only records the camera moves asked of it. */
function fakeMap(zoom: number) {
  const moves: { kind: string; options: unknown; eventData: unknown }[] = [];
  const map = {
    getContainer: () => ({ clientWidth: 1440, clientHeight: 900 }),
    getZoom: () => zoom,
    unproject: ([x, y]: [number, number]) => ({ x, y }),
    cameraForBounds: () => ({ center: { lng: -95.85, lat: 37.95 }, zoom: 3.4 }),
    easeTo: (options: unknown, eventData?: unknown) =>
      moves.push({ kind: "ease", options, eventData }),
    flyTo: (options: unknown, eventData?: unknown) =>
      moves.push({ kind: "fly", options, eventData }),
  };
  return { map: map as unknown as MapRef, moves };
}

test("a picked place lands in the middle of the map the cards leave in view", () => {
  // A wide screen: the search card on the left, a panel on the right.
  assert.deepEqual(
    offsetFor({ top: 0, right: 408, bottom: 0, left: 504 }),
    [48, 0],
  );
  // A narrow one: the search card at the top, the sheet at the foot.
  assert.deepEqual(
    offsetFor({ top: 132, right: 0, bottom: 380, left: 0 }),
    [0, -124],
  );
});

test("the middle of what the cards leave in view is the map's middle, offset", () => {
  const cover = { top: 0, right: 408, bottom: 0, left: 504 };
  assert.deepEqual(middleOfView(1440, 900, cover), { x: 768, y: 450 });
  const [dx, dy] = offsetFor(cover);
  assert.deepEqual({ x: 1440 / 2 + dx, y: 900 / 2 + dy }, { x: 768, y: 450 });
});

test("a zoom step from the toolbar zooms around the middle left in view, as a move by hand", () => {
  const { map, moves } = fakeMap(6);
  const byHand = { originalEvent: new Event("click") };
  zoomStep(map, { top: 0, right: 0, bottom: 0, left: 504 }, 1, byHand);
  assert.deepEqual(moves, [
    {
      kind: "ease",
      options: { zoom: 7, around: { x: 972, y: 450 }, duration: 300 },
      eventData: byHand,
    },
  ]);
});

test("finding the visitor is the site's own move, so the page's address never holds it", () => {
  const { map, moves } = fakeMap(5);
  showPoint(
    map,
    { lng: -78.6, lat: 35.8 },
    { top: 132, right: 0, bottom: 0, left: 0 },
  );
  assert.deepEqual(moves, [
    {
      kind: "fly",
      options: { center: [-78.6, 35.8], zoom: 13, offset: [0, 66] },
      eventData: undefined,
    },
  ]);
});

test("the whole country lands in the middle of what the cards leave in view", () => {
  const { map, moves } = fakeMap(9);
  // A phone with its sheet open covers more at the foot than at the top.
  const cover = { top: 132, right: 0, bottom: 380, left: 0 };
  const byHand = { originalEvent: new Event("click") };
  showCountry(map, cover, byHand);
  assert.equal(moves.length, 1);
  const [{ options, eventData }] = moves;
  assert.deepEqual((options as { offset: unknown }).offset, offsetFor(cover));
  assert.equal(eventData, byHand);
});

test("a double click's zoom is a move by hand, so the page's address follows it", () => {
  const { map, moves } = fakeMap(6);
  const byHand = { originalEvent: new Event("dblclick") };
  const cover = { top: 0, right: 0, bottom: 0, left: 504 };
  zoomAt(map, { lng: -78.6, lat: 35.8 }, cover, null, false, byHand);
  assert.deepEqual(moves, [
    {
      kind: "ease",
      options: { zoom: 7, around: [-78.6, 35.8], duration: 300 },
      eventData: byHand,
    },
  ]);
});

test("the map zooms out far enough for the lower 48 to fit beside an open panel", () => {
  // At zoom z the world is 512 × 2^z pixels around; the lower 48 spans 57.9° of it.
  const width = (zoom: number) => (512 * 2 ** zoom * (124.8 - 66.9)) / 360;
  // A 1440px screen with the search card and a panel open, less the margins.
  const beside = 1440 - 504 - 408 - 2 * 32;
  assert.ok(width(ZOOM_LIMITS.min) <= beside, `${width(ZOOM_LIMITS.min)}px`);
});
