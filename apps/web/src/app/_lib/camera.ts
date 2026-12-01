import type { MapRef } from "react-map-gl/mapbox";
import type { Suggestion } from "./geocode";

/** How much of the map's edges a panel covers, in pixels. */
export type Cover = { top: number; right: number; bottom: number };

/** How far up a narrow screen's sheet comes: about half the screen, or nearly all of it. */
export const SHEET_SNAP_POINTS = [0.45, 0.92];

// The side card is w-96 at right-3, with as much again to spare. On a
// narrow screen the search card covers the top, and the sheet, which opens
// at its first snap point, the foot.
const SIDE_CARD = 384 + 24;
const SEARCH_CARD = 132;
const SHEET_SHARE = SHEET_SNAP_POINTS[0] ?? 0.45;

/** What an open panel covers: the side card on a wide screen, the search card and the sheet on a narrow one. */
export function panelCover(map: MapRef, wide: boolean): Cover {
  if (wide) return { top: 0, right: SIDE_CARD, bottom: 0 };
  const height = map.getContainer().clientHeight;
  return {
    top: SEARCH_CARD,
    right: 0,
    bottom: Math.round(height * SHEET_SHARE),
  };
}

/**
 * Where the middle of the part left in view sits, from the map's own middle.
 * Mapbox's offset moves one camera move's target, where its padding would
 * stay on the map for every move after.
 */
function offsetFor(cover: Cover): [number, number] {
  return [-cover.right / 2, (cover.top - cover.bottom) / 2];
}

/** Moves a picked point into the part of the map a panel leaves in view, if a panel would hide it. */
export function reveal(
  map: MapRef,
  point: { lng: number; lat: number },
  cover: Cover,
): void {
  const { x, y } = map.project([point.lng, point.lat]);
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const seen =
    x <= width - cover.right && y >= cover.top && y <= height - cover.bottom;
  if (seen) return;
  map.easeTo({
    center: [point.lng, point.lat],
    offset: offsetFor(cover),
    duration: 300,
  });
}

/**
 * Moves the map to a picked place: close in on an address, which opens a
 * panel, so it lands in the part left in view; or fit an area.
 */
export function showPlace(map: MapRef, place: Suggestion, cover: Cover): void {
  if (place.isAddress) {
    map.flyTo({
      center: [place.lng, place.lat],
      zoom: Math.max(map.getZoom(), 14),
      offset: offsetFor(cover),
    });
  } else if (place.bbox) {
    const [west, south, east, north] = place.bbox;
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 48, maxZoom: 13 },
    );
  } else {
    map.flyTo({ center: [place.lng, place.lat], zoom: 12 });
  }
}
