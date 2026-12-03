import type { GeoJSONSource } from "mapbox-gl";
import type { MapRef } from "react-map-gl/mapbox";

/*
 * Two hexagons the map marks over the cells: the one under the pointer,
 * outlined, and the one the camera has just landed on, lit for a moment
 * (cell-marks.tsx draws them). Each is the only feature in a source of its
 * own, its outline taken from the tile it was found in, where the API
 * writes it whole. A mark so costs the map one hexagon. Marked in the
 * cells' own layers by feature-state, it had Mapbox carry the mark's paint
 * for every hexagon in every tile, and draw the flash over all of them.
 */

type MapInstance = ReturnType<MapRef["getMap"]>;
type Data = Parameters<GeoJSONSource["setData"]>[0];

export const HOVER_MARK = {
  source: "hovered-cell",
  line: "hovered-cell-line",
} as const;

export const FLASH_MARK = {
  source: "arrival-flash",
  fill: "arrival-flash-fill",
  line: "arrival-flash-line",
} as const;

/** The marked hexagon's id in its source, which the flash's feature-state goes by. */
export const MARKED_ID = 1;

/** A mark's source with no hexagon in it. */
export const NO_CELL: Data = { type: "FeatureCollection", features: [] };

type Outline = Extract<Data, { type: "Polygon" | "MultiPolygon" }>;

/** A tile feature's hexagon, as Mapbox gives it back: in longitude and latitude. */
function outlineOf(feature: unknown): Outline | null {
  const geometry = (feature as { geometry?: Outline } | null | undefined)
    ?.geometry;
  const type = geometry?.type;
  return type === "Polygon" || type === "MultiPolygon" ? geometry : null;
}

/** Marks a tile feature's hexagon in a mark's source; whether it had one to mark. */
export function showCell(
  map: MapInstance,
  source: string,
  feature: unknown,
): boolean {
  const outline = outlineOf(feature);
  const mark = map.getSource<GeoJSONSource>(source);
  if (!outline || !mark) return false;
  mark.setData({
    type: "Feature",
    id: MARKED_ID,
    geometry: outline,
    properties: {},
  });
  return true;
}

/** Takes the hexagon out of a mark's source. */
export function clearCell(map: MapInstance, source: string): void {
  map.getSource<GeoJSONSource>(source)?.setData(NO_CELL);
}
