import type { Map as MapboxMap } from "mapbox-gl";

/**
 * From this zoom on, the map shows house numbers, and they are what a
 * pointer picks: a home's address, rather than a hexagon. Below it, the
 * hexagons are picked.
 */
export const HOME_ZOOM = 17;

/** The basemap layer of house numbers: see basemap.ts. */
export const HOUSE_NUMBERS = "isp-house-numbers";

/** A house number on the map: where it stands, and the number. */
export type Home = { lng: number; lat: number; number: string };

/** How far a pointer may be from a house number and still mean it, in pixels: a hover, and a click or a tap. */
export const REACH = { hover: 16, click: 24 };

type Found = {
  geometry: { type: string; coordinates?: unknown };
  properties?: Record<string, unknown> | null;
};

/** A found feature as a home, if it is a house number's point. */
function homeOf(feature: Found): Home | null {
  const { geometry, properties } = feature;
  if (geometry.type !== "Point" || !Array.isArray(geometry.coordinates)) {
    return null;
  }
  const [lng, lat] = geometry.coordinates as number[];
  const number = properties?.house_num;
  if (lng === undefined || lat === undefined || !number) return null;
  return { lng, lat, number: String(number) };
}

/** The house number nearest a point on screen, within reach, once the map is at street zoom. */
export function homeNear(
  map: MapboxMap,
  point: { x: number; y: number },
  reach: number,
): Home | null {
  if (map.getZoom() < HOME_ZOOM || !map.getLayer(HOUSE_NUMBERS)) return null;
  const box: [[number, number], [number, number]] = [
    [point.x - reach, point.y - reach],
    [point.x + reach, point.y + reach],
  ];
  let nearest: Home | null = null;
  let distance = reach;
  for (const feature of map.queryRenderedFeatures(box, {
    layers: [HOUSE_NUMBERS],
  })) {
    const home = homeOf(feature as unknown as Found);
    if (!home) continue;
    const at = map.project([home.lng, home.lat]);
    const away = Math.hypot(at.x - point.x, at.y - point.y);
    if (away <= distance) {
      nearest = home;
      distance = away;
    }
  }
  return nearest;
}

/** Whether two homes are the same one. */
export function sameHome(a: Home | null, b: Home | null): boolean {
  if (!a || !b) return a === b;
  return a.number === b.number && a.lng === b.lng && a.lat === b.lat;
}
