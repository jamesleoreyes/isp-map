import type { MapRef } from "react-map-gl/mapbox";
import { type Bounds, easeInOut, offsetFor } from "./camera.ts";
import {
  boxOf,
  CLEAR,
  isClear,
  leastPan,
  panBy,
  unionOf,
} from "./clear-pan.ts";
import { type Box, coverOf, largestOf } from "./cover.ts";

/** A place kept in view: where its letter goes, and a hexagon's outline. */
export type Shape = {
  point: { lng: number; lat: number };
  boundary: [number, number][] | null;
};

// Half a letter's badge, as large as it's drawn lit (compare-marks.tsx).
const BADGE = 15;
const FIT_MS = 500;

/** A place's box on the map's screen: its outline, and its letter's badge around its point. */
function shapeBox(map: MapRef, { point, boundary }: Shape): Box | null {
  return unionOf([
    boxOf(map, boundary ?? []),
    boxOf(map, [[point.lng, point.lat]], BADGE),
  ]);
}

/** The box around places, as [longitude, latitude]. */
function boundsOf(shapes: readonly Shape[]): Bounds {
  const points = shapes.flatMap(({ point, boundary }) => [
    [point.lng, point.lat] as [number, number],
    ...(boundary ?? []),
  ]);
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/**
 * Zooms out until the places fit in the most room the cards leave, around
 * their middle, which lands in that room's middle. Mapbox fits a box
 * inside the padding but centers it on the whole map, so the fit is moved
 * to that middle. It never zooms in.
 */
function zoomOutTo(map: MapRef, shapes: readonly Shape[], room: Box): void {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const cover = coverOf(room, width, height);
  const pad = CLEAR + BADGE;
  const camera = map.cameraForBounds(boundsOf(shapes), {
    padding: {
      top: cover.top + pad,
      right: cover.right + pad,
      bottom: cover.bottom + pad,
      left: cover.left + pad,
    },
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  });
  if (!camera?.center || camera.zoom === undefined) return;
  map.easeTo({
    center: camera.center,
    zoom: Math.min(map.getZoom(), camera.zoom),
    offset: offsetFor(cover),
    duration: FIT_MS,
    easing: easeInOut,
  });
}

/**
 * Keeps places in view, clear of the cards. If each is in the clear, the
 * map holds still. Otherwise it pans by the least that shows them all, or
 * where they can't all fit at this zoom, zooms out until they do. It's the
 * site's own move, so the page's address never follows it.
 */
export function fitPlaces(
  map: MapRef,
  shapes: readonly Shape[],
  rooms: readonly Box[],
): void {
  const boxes = shapes.map((shape) => shapeBox(map, shape));
  if (boxes.every((box) => !box || isClear(box, rooms))) return;
  const all = unionOf(boxes);
  const largest = largestOf(rooms);
  if (!all || !largest) return;
  const shift = leastPan(all, rooms);
  if (!shift) zoomOutTo(map, shapes, largest);
  else if (shift[0] !== 0 || shift[1] !== 0) panBy(map, shift);
}
