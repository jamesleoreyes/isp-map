"use client";

import { type RefObject, useEffect } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { cellOf } from "./use-cell-hover";

/**
 * Whether any home in view matches the filter: "none" when cells are in
 * view but not one home in them matches, "unknown" when no cell is in
 * view at all, as over the sea.
 */
export type Matches = "some" | "none" | "unknown";

/**
 * Reports, each time the map settles, whether any home in view matches
 * the filter, as each cell's tile says how many of its homes do.
 */
export function useMatchesInView(
  mapRef: RefObject<MapRef | null>,
  layerId: string,
  ready: boolean,
  onChange?: (matches: Matches) => void,
): void {
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready || !onChange) return;
    const check = () => {
      if (!map.getLayer(layerId)) return;
      const cells = map.queryRenderedFeatures({ layers: [layerId] });
      if (cells.length === 0) return onChange("unknown");
      const some = cells.some((cell) => (cellOf(cell)?.matched ?? 0) > 0);
      onChange(some ? "some" : "none");
    };
    map.on("idle", check);
    return () => {
      map.off("idle", check);
    };
  }, [mapRef, layerId, ready, onChange]);
}
