import type { MapRef } from "react-map-gl/mapbox";

/** The map's view, as the site asks the API about it: a box in degrees, and a zoom. */
export type View = {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
};

type Box = Omit<View, "zoom">;

/** The grid a box snaps out to: finer as the map zooms in, so a small pan asks the same question. */
function gridFor(zoom: number): number {
  if (zoom >= 9) return 0.05;
  return zoom >= 6 ? 0.25 : 1;
}

function snap(value: number, grid: number, outward: "up" | "down"): number {
  const steps =
    outward === "up" ? Math.ceil(value / grid) : Math.floor(value / grid);
  return Number((steps * grid).toFixed(4));
}

/** A box snapped out to its zoom's grid, kept on the map, with the zoom made whole. */
export function snapView(box: Box, zoom: number): View {
  const whole = Math.floor(zoom);
  const grid = gridFor(whole);
  return {
    west: Math.max(-180, snap(box.west, grid, "down")),
    south: Math.max(-85, snap(box.south, grid, "down")),
    east: Math.min(180, snap(box.east, grid, "up")),
    north: Math.min(85, snap(box.north, grid, "up")),
    zoom: whole,
  };
}

/** What the map is showing, snapped; null before it has a box. */
export function viewOf(map: MapRef): View | null {
  const bounds = map.getBounds();
  if (!bounds) return null;
  return snapView(
    {
      west: bounds.getWest(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      north: bounds.getNorth(),
    },
    map.getZoom(),
  );
}

/** Where the map looks: its centre and zoom, as the page's address keeps them. */
export type At = { lat: number; lng: number; zoom: number };

/** Where the map opens without an address saying otherwise: the Carolinas. */
export const DEFAULT_AT: At = { lat: 35.3, lng: -79.4, zoom: 6 };

/**
 * The page's address keeps the view coarse: the centre to about a kilometre
 * and the zoom no closer than a town. After a search the map sits on the
 * address, and the page's address never holds what was searched.
 */
const KEPT_ZOOM = 12;

/** "35.78,-78.64,9.5" as a view, or null for anything else. */
export function parseAt(text: string | null): At | null {
  const parts = text?.split(",").map(Number);
  if (parts?.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }
  const [lat = 0, lng = 0, zoom = 0] = parts;
  if (Math.abs(lat) > 85 || Math.abs(lng) > 180 || zoom < 0 || zoom > 22) {
    return null;
  }
  return { lat, lng, zoom };
}

/** A view as the page's address writes it, coarsened. */
export function formatAt(at: At): string {
  const zoom = Math.min(KEPT_ZOOM, Math.round(at.zoom * 10) / 10);
  return [at.lat.toFixed(2), at.lng.toFixed(2), zoom].join(",");
}

export function sameView(a: View | null, b: View): boolean {
  return (
    a !== null &&
    a.west === b.west &&
    a.south === b.south &&
    a.east === b.east &&
    a.north === b.north &&
    a.zoom === b.zoom
  );
}
