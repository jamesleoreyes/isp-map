import type { MapRef } from "react-map-gl/mapbox";
import { type Cover, offsetFor, sidePanel } from "./camera.ts";

/**
 * How far down the side panel may reach while it sets places side by side,
 * as a share of the map's height: the panel's own class says the same.
 */
const SIDE_BY_SIDE_SHARE = 0.62;

/**
 * The cover with the side panel as tall as it's drawn, with as much again
 * to spare as at its side: for a pick made while the panel stays as it is,
 * such as a place joining a comparison, so a pick below the panel leaves
 * the map be. Where the panel grows as places join, setting them side by
 * side, it covers as much as it may grow to: across to the search card,
 * and as far down as it goes; so the places compared stay below it.
 */
export function asDrawn(map: MapRef, cover: Cover, grows = false): Cover {
  const panel = cover.right > 0 ? sidePanel(map) : null;
  if (!panel) return cover;
  const container = map.getContainer();
  const bottom =
    panel.getBoundingClientRect().bottom -
    container.getBoundingClientRect().top;
  if (!grows) return { ...cover, rightReach: bottom + 24 };
  const tallest = container.clientHeight * SIDE_BY_SIDE_SHARE;
  return {
    ...cover,
    right: container.clientWidth - cover.left,
    rightReach: Math.max(bottom, tallest) + 24,
  };
}

/**
 * Where a point the cards would hide goes, from the map's middle: the
 * middle of the room beside them; or, where the panel on the right stops
 * short of the foot with more room under it than beside it, the middle of
 * the room under it.
 */
export function spotFor(
  cover: Cover,
  width: number,
  height: number,
): [number, number] {
  const beside = width - cover.left - cover.right;
  const reach = cover.rightReach;
  const under = reach === undefined ? 0 : height - cover.bottom - reach;
  if (reach === undefined || under <= beside) return offsetFor(cover);
  return [width / 2 - cover.right / 2, reach + under / 2 - height / 2];
}

/**
 * Whether a point on the map's screen is in the part the cards leave in
 * view, as far in from their edges and the screen's as `margin`.
 */
function clearOf(
  cover: Cover,
  [x, y]: [number, number],
  [width, height]: [number, number],
  margin = 0,
): boolean {
  const underRight =
    x > width - cover.right - margin &&
    y < (cover.rightReach ?? height) + margin;
  return (
    !underRight &&
    x >= cover.left + margin &&
    x <= width - margin &&
    y >= cover.top + margin &&
    y <= height - cover.bottom - margin
  );
}

/** Moves a picked point into the part of the map the cards leave in view, if they would hide it. */
export function reveal(
  map: MapRef,
  point: { lng: number; lat: number },
  cover: Cover,
): void {
  const { x, y } = map.project([point.lng, point.lat]);
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  if (clearOf(cover, [x, y], [width, height])) return;
  map.easeTo({
    center: [point.lng, point.lat],
    offset: spotFor(cover, width, height),
    duration: 300,
  });
}

// How far in from the cards' edges a place shown whole stays.
const CLEAR = 16;

/**
 * Brings a place wholly into the part of the map the cards leave in view,
 * a little in from their edges, if any of it is hidden or off the screen:
 * a hexagon by every corner of its outline, an address by its point. It
 * moves to the middle of the most room there is, at the same zoom.
 */
export function revealWhole(
  map: MapRef,
  place: {
    point: { lng: number; lat: number };
    boundary: [number, number][] | null;
  },
  cover: Cover,
): void {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const corners = place.boundary ?? [[place.point.lng, place.point.lat]];
  const whole = corners.every(([lng, lat]) => {
    const { x, y } = map.project([lng, lat]);
    return clearOf(cover, [x, y], [width, height], CLEAR);
  });
  if (whole) return;
  map.easeTo({
    center: [place.point.lng, place.point.lat],
    offset: spotFor(cover, width, height),
    duration: 400,
  });
}
