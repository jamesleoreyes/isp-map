import type { MapRef } from "react-map-gl/mapbox";
import type { Suggestion } from "./geocode";

/** How much of the map's edges the cards over it cover, in pixels. */
export type Cover = {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /**
   * How far down the card on the right reaches, in pixels from the top,
   * where it's known to stop short of the foot; otherwise the whole way.
   */
  rightReach?: number;
};

/** How far up a narrow screen's sheet comes: about half the screen, or nearly all of it. */
export const SHEET_SNAP_POINTS = [0.45, 0.92];

/**
 * How far the map zooms out and in: far enough for the lower 48 to fit in
 * what a panel or a phone's sheet leaves in view, and close enough to pick
 * a home. Out there it draws the coarsest cells, as it does at zoom 3.
 */
export const ZOOM_LIMITS = { min: 2, max: 18 } as const;

// On a wide screen the side card is w-96 at right-3, and the search card,
// filters and all, w-[30rem] at left-3, each with as much again to spare.
// On a narrow screen the search card covers the top, and the sheet, which
// opens at its first snap point, the foot.
const SIDE_CARD = 384 + 24;
const SEARCH_SIDE = 480 + 24;
const SEARCH_CARD = 132;
const SHEET_SHARE = SHEET_SNAP_POINTS[0] ?? 0.45;

/**
 * How much of the map's side the side panel covers: as wide as it's drawn,
 * which comparing places makes wider, with as much again to spare; before
 * it's drawn, as wide as it opens.
 */
function sideCard(map: MapRef): number {
  const panel = sidePanel(map);
  return panel ? panel.offsetWidth + 24 : SIDE_CARD;
}

/** The side panel, once it's drawn. */
export function sidePanel(map: MapRef) {
  return map
    .getContainer()
    .ownerDocument?.querySelector<HTMLElement>("[data-slot=side-panel]");
}

/**
 * What the cards cover: on a wide screen the search card's side, and with a
 * panel open the other; on a narrow one the top, and with a panel open the
 * sheet at the foot.
 */
export function panelCover(map: MapRef, wide: boolean, open = true): Cover {
  if (wide) {
    return {
      top: 0,
      right: open ? sideCard(map) : 0,
      bottom: 0,
      left: SEARCH_SIDE,
    };
  }
  const height = map.getContainer().clientHeight;
  return {
    top: SEARCH_CARD,
    right: 0,
    bottom: open ? Math.round(height * SHEET_SHARE) : 0,
    left: 0,
  };
}

/**
 * Where the middle of the part left in view sits, from the map's own middle.
 * Mapbox's offset moves one camera move's target, where its padding would
 * stay on the map for every move after.
 */
export function offsetFor(cover: Cover): [number, number] {
  return [(cover.left - cover.right) / 2, (cover.top - cover.bottom) / 2];
}

/** A box on the map, its south-west corner then its north-east, as [longitude, latitude]. */
export type Bounds = [[number, number], [number, number]];

const CENTER_MS = 400;
// A hexagon already this close to the middle, in pixels, stays where it is.
const NEAR_MIDDLE = 24;

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** The middle of what the cards leave in view, in pixels from the map's top left. */
export function middleOfView(
  width: number,
  height: number,
  cover: Cover,
): { x: number; y: number } {
  return {
    x: cover.left + (width - cover.left - cover.right) / 2,
    y: cover.top + (height - cover.top - cover.bottom) / 2,
  };
}

/** The middle of a box, as [longitude, latitude]. */
export function middleOf([[west, south], [east, north]]: Bounds): [
  number,
  number,
] {
  return [(west + east) / 2, (south + north) / 2];
}

/**
 * Glides a picked hexagon to the middle of what the cards leave in view,
 * at the zoom the map is at: a click moves the map, never zooms it. One
 * already in the middle stays put. Without its bounds, the click's point
 * is centered instead.
 */
export function centerCell(
  map: MapRef,
  point: { lng: number; lat: number },
  cover: Cover,
  bounds: Bounds | null,
): void {
  const target: [number, number] = bounds
    ? middleOf(bounds)
    : [point.lng, point.lat];
  const { clientWidth, clientHeight } = map.getContainer();
  const middle = middleOfView(clientWidth, clientHeight, cover);
  const at = map.project(target);
  if (Math.hypot(at.x - middle.x, at.y - middle.y) < NEAR_MIDDLE) return;
  map.easeTo({
    center: target,
    offset: offsetFor(cover),
    duration: CENTER_MS,
    easing: easeInOut,
  });
}

const ZOOM_MS = 600;
const STEP_MS = 300;

/** The zoom at which a box spans about half of what the cards leave in view, if it fits at all. */
function halfFillZoom(
  map: MapRef,
  bounds: Bounds,
  cover: Cover,
): number | null {
  const { clientWidth, clientHeight } = map.getContainer();
  const side = Math.min(
    clientWidth - cover.left - cover.right,
    clientHeight - cover.top - cover.bottom,
  );
  const margin = Math.round(side / 4);
  const camera = map.cameraForBounds(bounds, {
    padding: {
      top: cover.top + margin,
      right: cover.right + margin,
      bottom: cover.bottom + margin,
      left: cover.left + margin,
    },
  });
  return camera?.zoom ?? null;
}

/**
 * A double click or tap. On a hexagon it zooms in until the hexagon sits
 * large in the middle of what the cards leave in view, and always at least
 * a step closer. Anywhere else, or with Shift held, it steps in or out
 * around the point, as maps do. Either way it's a move by hand, so the
 * page's address follows it.
 */
export function zoomAt(
  map: MapRef,
  point: { lng: number; lat: number },
  cover: Cover,
  bounds: Bounds | null,
  out: boolean,
  byHand: ByHand,
): void {
  const zoom = map.getZoom();
  const fit = bounds && !out ? halfFillZoom(map, bounds, cover) : null;
  if (!bounds || fit === null) {
    map.easeTo(
      {
        zoom: zoom + (out ? -1 : 1),
        around: [point.lng, point.lat],
        duration: STEP_MS,
      },
      byHand,
    );
    return;
  }
  map.easeTo(
    {
      center: middleOf(bounds),
      zoom: Math.max(fit, zoom + 1),
      offset: offsetFor(cover),
      duration: ZOOM_MS,
      easing: easeInOut,
    },
    byHand,
  );
}

/**
 * Moves the map to a picked place: close in on an address, which opens a
 * panel, so it lands in the part left in view; or fit an area.
 */
export function showPlace(map: MapRef, place: Suggestion, cover: Cover): void {
  if (place.kind === "address") {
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

// The lower 48, which the map opens on when it has nowhere else to be.
const COUNTRY: Bounds = [
  [-124.8, 24.4],
  [-66.9, 49.4],
];
const MARGIN = 32;
const SHOW_MS = 800;
// Where finding someone lands: close enough to see their streets' cells.
const NEAR_ZOOM = 13;

/**
 * A move someone asked for with the map's own controls. It carries their
 * click, as a drag carries its pointer, so the page's address follows it.
 */
export type ByHand = { originalEvent: Event };

/** Zooms a step in or out around the middle of what the cards leave in view. */
export function zoomStep(
  map: MapRef,
  cover: Cover,
  step: 1 | -1,
  byHand: ByHand,
): void {
  const { clientWidth, clientHeight } = map.getContainer();
  const { x, y } = middleOfView(clientWidth, clientHeight, cover);
  map.easeTo(
    {
      zoom: map.getZoom() + step,
      around: map.unproject([x, y]),
      duration: STEP_MS,
    },
    byHand,
  );
}

/**
 * Eases the map out (or in) to the whole country, in the middle of what the
 * cards leave in view, facing north. Mapbox fits a box inside the padding
 * but centers it on the whole map, so the fit is moved to that middle.
 */
export function showCountry(map: MapRef, cover: Cover, byHand: ByHand): void {
  const camera = map.cameraForBounds(COUNTRY, {
    padding: {
      top: cover.top + MARGIN,
      right: cover.right + MARGIN,
      bottom: cover.bottom + MARGIN,
      left: cover.left + MARGIN,
    },
  });
  if (!camera?.center || camera.zoom === undefined) return;
  map.easeTo(
    {
      center: camera.center,
      zoom: camera.zoom,
      offset: offsetFor(cover),
      bearing: 0,
      pitch: 0,
      duration: SHOW_MS,
      easing: easeInOut,
    },
    byHand,
  );
}

/**
 * Flies to where someone is, at a street's zoom or closer, clear of the
 * cards. It's the site's own move, so the page's address never holds it.
 */
export function showPoint(
  map: MapRef,
  point: { lng: number; lat: number },
  cover: Cover,
): void {
  map.flyTo({
    center: [point.lng, point.lat],
    zoom: Math.max(map.getZoom(), NEAR_ZOOM),
    offset: offsetFor(cover),
  });
}
