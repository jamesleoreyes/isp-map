"use client";

import { type RefObject, useCallback, useRef } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import type { Bounds, ByHand } from "./camera";
import { cellBounds } from "./cell-bounds";
import { HOME_ZOOM, type Home, homeNear, REACH } from "./homes";
import { cellAt, type HoveredCell } from "./use-cell-hover";

// Two clicks or taps this close in time and place make a double, as they
// do on maps everywhere.
const DOUBLE_MS = 400;
const DOUBLE_PX = 24;

type Point = { lng: number; lat: number };

export type ClickHandlers = {
  /** A click on a cell, or null for a click anywhere else, where it landed, and the cell's box on the map. */
  onCellClick: (
    cell: (HoveredCell & { tiles: string }) | null,
    at: Point,
    bounds: Bounds | null,
  ) => void;
  /** A click on a house number at street zoom. */
  onHomeClick: (home: Home) => void;
  /**
   * A double click or tap: where, the box of the cell its first click
   * picked, if any, whether Shift asks to zoom out, and the click, which
   * makes its zoom a move by hand.
   */
  onDoubleClick: (
    at: Point,
    bounds: Bounds | null,
    out: boolean,
    byHand: ByHand,
  ) => void;
};

type First = { time: number; x: number; y: number; bounds: Bounds | null };

/**
 * A click on the map, and what a second one soon after on the same spot
 * makes of it: a double. The first click picks at once. The second picks
 * nothing, since the map may already be moving under it, and zooms in on
 * what the first one picked.
 */
export function useMapClick(
  mapRef: RefObject<MapRef | null>,
  { source, fill, tiles }: { source: string; fill: string; tiles: string },
  { onCellClick, onHomeClick, onDoubleClick }: ClickHandlers,
) {
  const first = useRef<First | null>(null);
  return useCallback(
    (event: MapMouseEvent) => {
      const map = mapRef.current?.getMap();
      if (!map) return;
      const { x, y } = event.point;
      const time = performance.now();
      const before = first.current;
      const near = before && Math.hypot(x - before.x, y - before.y) < DOUBLE_PX;
      if (before && near && time - before.time < DOUBLE_MS) {
        first.current = null;
        onDoubleClick(
          event.lngLat,
          before.bounds,
          event.originalEvent.shiftKey,
          { originalEvent: event.originalEvent },
        );
        return;
      }
      if (map.getZoom() >= HOME_ZOOM) {
        first.current = { time, x, y, bounds: null };
        const home = homeNear(map, event.point, REACH.click);
        if (home) onHomeClick(home);
        return;
      }
      // react-map-gl can reuse a mousemove's features after the buffers swap.
      const cell = cellAt(map, fill, event.point);
      const bounds = cell ? cellBounds(map, source, cell.h3) : null;
      first.current = { time, x, y, bounds };
      onCellClick(cell && { ...cell, tiles }, event.lngLat, bounds);
    },
    [mapRef, tiles, source, fill, onCellClick, onHomeClick, onDoubleClick],
  );
}
