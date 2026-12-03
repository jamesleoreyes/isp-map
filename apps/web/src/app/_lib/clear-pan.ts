import type { MapRef } from "react-map-gl/mapbox";
import { easeInOut } from "./camera.ts";
import { type Box, largestOf } from "./cover.ts";

/** How far in from the edges of the room the cards leave a place kept clear of them stays. */
export const CLEAR = 8;

const PAN_MS = 300;

/** A room, CLEAR in from each of its edges. */
export function insetOf(room: Box): Box {
  return {
    left: room.left + CLEAR,
    top: room.top + CLEAR,
    right: room.right - CLEAR,
    bottom: room.bottom - CLEAR,
  };
}

/**
 * The least shift along one of the map's sides that puts a span inside
 * another: none if it's in, or onto the other's middle if it's longer.
 * Less than a pixel is none.
 */
function shiftOn(low: number, high: number, min: number, max: number) {
  let shift = 0;
  if (high - low > max - min) shift = (min + max - low - high) / 2;
  else if (low < min) shift = min - low;
  else if (high > max) shift = max - high;
  return Math.round(shift) || 0;
}

/** The least shift, in pixels, that puts a box inside a room, or in its middle where it's too big. */
export function clearPan(box: Box, room: Box): [number, number] {
  return [
    shiftOn(box.left, box.right, room.left, room.right),
    shiftOn(box.top, box.bottom, room.top, room.bottom),
  ];
}

/** Whether a box would fit in a room, moved. */
const fitsIn = (box: Box, room: Box) =>
  box.right - box.left <= room.right - room.left &&
  box.bottom - box.top <= room.bottom - room.top;

const inside = (box: Box, room: Box) =>
  box.left >= room.left &&
  box.right <= room.right &&
  box.top >= room.top &&
  box.bottom <= room.bottom;

/** Whether a box is in the clear: inside one of the rooms the cards leave. */
export function isClear(box: Box, rooms: readonly Box[]): boolean {
  return rooms.some((room) => inside(box, insetOf(room)));
}

/**
 * The least shift that puts a box in the clear, inside the nearest of the
 * rooms the cards leave that it fits in, or null if it fits in none.
 */
export function leastPan(
  box: Box,
  rooms: readonly Box[],
): [number, number] | null {
  let best: [number, number] | null = null;
  for (const room of rooms.map(insetOf)) {
    if (!fitsIn(box, room)) continue;
    const shift = clearPan(box, room);
    if (!best || Math.hypot(...shift) < Math.hypot(...best)) best = shift;
  }
  return best;
}

/** The box on the map's screen around [longitude, latitude] points, `pad` out from them. */
export function boxOf(
  map: MapRef,
  points: readonly [number, number][],
  pad = 0,
): Box | null {
  if (points.length === 0) return null;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const point of points) {
    const { x, y } = map.project(point);
    xs.push(x);
    ys.push(y);
  }
  return {
    left: Math.min(...xs) - pad,
    top: Math.min(...ys) - pad,
    right: Math.max(...xs) + pad,
    bottom: Math.max(...ys) + pad,
  };
}

/** The box around boxes. */
export function unionOf(boxes: readonly (Box | null)[]): Box | null {
  return boxes.reduce<Box | null>((all, box) => {
    if (!box || !all) return box ?? all;
    return {
      left: Math.min(all.left, box.left),
      top: Math.min(all.top, box.top),
      right: Math.max(all.right, box.right),
      bottom: Math.max(all.bottom, box.bottom),
    };
  }, null);
}

/**
 * Pans the map so what's on it shifts by `shift` on its screen: the site's
 * own move, with no event, so the page's address never follows it.
 */
export function panBy(map: MapRef, [dx, dy]: [number, number]): void {
  // The camera moves the other way, and by 0 - x, so no shift is 0, not -0.
  map.panBy([0 - dx, 0 - dy], { duration: PAN_MS, easing: easeInOut });
}

/**
 * Pans a picked place out from under the cards, by the least that shows
 * it whole, if they or the screen's edges would hide any of it: a hexagon
 * by its corners, an address by its point. A place too big for any room
 * goes to the middle of the largest. A place in the clear stays put.
 */
export function clearPlace(
  map: MapRef,
  points: readonly [number, number][],
  rooms: readonly Box[],
): void {
  const box = boxOf(map, points);
  const largest = largestOf(rooms);
  if (!box || !largest || isClear(box, rooms)) return;
  const [dx, dy] = leastPan(box, rooms) ?? clearPan(box, insetOf(largest));
  if (dx !== 0 || dy !== 0) panBy(map, [dx, dy]);
}
