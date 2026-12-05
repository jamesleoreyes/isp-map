"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import type { Spot } from "./aim";
import { clearCell, HOVER_MARK, showCell } from "./cell-marks";
import { HOME_ZOOM } from "./homes";

/** The cell under the pointer, as the legend shows it. */
export type HoveredCell = {
  h3: string;
  share: number;
  homes: number;
  matched: number;
  /** The best download tier the filter's technologies and upload reach there, or 0. */
  best: number;
};

/** A tile feature's cell, from the properties mvt.ts in the API writes. */
export function cellOf(feature: unknown): HoveredCell | null {
  const props = (
    feature as { properties?: Record<string, unknown> | null } | undefined
  )?.properties;
  if (
    !props ||
    typeof props.h3 !== "string" ||
    typeof props.n !== "number" ||
    typeof props.m !== "number"
  )
    return null;
  return {
    h3: props.h3,
    share: Number(props.s),
    homes: props.n,
    matched: props.m,
    best: Number(props.b ?? 0),
  };
}

/** Hit-test the displayed fill at the point where the input occurred. */
export function cellAt(
  map: ReturnType<MapRef["getMap"]>,
  fill: string,
  { x, y }: Spot,
) {
  if (!map.getLayer(fill)) return null;
  const [feature] = map.queryRenderedFeatures([x, y], { layers: [fill] });
  return cellOf(feature);
}

type Front = { source: string; fill: string };

/**
 * Reads the hexagon under the pointer again as the tiles change under it,
 * though it hasn't moved: a wheel's zoom brings finer hexagons, tiles come
 * in, or the copies of the cells trade places, and the outline and the
 * legend's numbers are for the hexagon drawn there now, in the new filter.
 * At street zoom the pointer is on the house numbers, so it lets go.
 */
function useFollowTiles(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
  { source, fill }: Front,
  pointer: RefObject<Spot | null>,
  mark: (feature: unknown) => void,
) {
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready) return;
    let frame = 0;
    const look = () => {
      frame = 0;
      const at = pointer.current;
      if (!at || !map.getLayer(fill)) return;
      const street = map.getZoom() >= HOME_ZOOM;
      const [feature] = street
        ? []
        : map.queryRenderedFeatures([at.x, at.y], { layers: [fill] });
      mark(feature ?? null);
    };
    // At most once a frame, however many tiles come in it.
    const soon = () => {
      frame ||= requestAnimationFrame(look);
    };
    const onTile = (event: { sourceId?: string; tile?: unknown }) => {
      if (event.sourceId === source && event.tile) soon();
    };
    map.on("sourcedata", onTile);
    map.on("idle", soon);
    // A copy just put on show is read at once.
    soon();
    return () => {
      cancelAnimationFrame(frame);
      map.off("sourcedata", onTile);
      map.off("idle", soon);
    };
  }, [mapRef, ready, source, fill, pointer, mark]);
}

/**
 * Outlines the cell under the pointer and reports it. The outline is the
 * hexagon's own, in a source of its own (cell-marks.ts), so it stays put
 * as the copies of the cells trade places, and only a new hexagon changes
 * it. A touch screen aims instead (use-cell-aim.ts), with the same outline
 * and report, through `aimAt`. What's reported goes to the hover store,
 * which passes on only what's new.
 */
export function useCellHover(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
  front: Front,
  onHover: (cell: HoveredCell | null) => void,
) {
  const hovered = useRef<string | null>(null);
  // Where the pointer last was over the map: none until it's been there,
  // and never on a touch screen, which aims instead.
  const pointer = useRef<Spot | null>(null);
  const mark = useCallback(
    (feature: unknown) => {
      const map = mapRef.current?.getMap();
      if (!map) return;
      const cell = cellOf(feature);
      const id = cell?.h3 ?? null;
      if (hovered.current !== id) {
        hovered.current = id;
        if (id) showCell(map, HOVER_MARK.source, feature);
        else clearCell(map, HOVER_MARK.source);
        // A cell opens its panel when clicked.
        map.getCanvas().style.cursor = id ? "pointer" : "";
      }
      onHover(cell);
    },
    [mapRef, onHover],
  );
  useFollowTiles(mapRef, ready, front, pointer, mark);
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      pointer.current = { x: event.point.x, y: event.point.y };
      mark(event.features?.[0] ?? null);
    },
    [mark],
  );
  const onMouseLeave = useCallback(() => {
    pointer.current = null;
    mark(null);
  }, [mark]);
  return { onMouseMove, onMouseLeave, aimAt: mark };
}
