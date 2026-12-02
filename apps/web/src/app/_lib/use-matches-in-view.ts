"use client";

import { type RefObject, useEffect } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { type InView, inViewOf } from "./in-view";
import { cellOf } from "./use-cell-hover";

/**
 * Reports, each time the map settles, what's in view: whether any home
 * there matches the filter, and how many homes there are and match, as
 * each cell's tile says.
 */
export function useMatchesInView(
  mapRef: RefObject<MapRef | null>,
  layerId: string,
  ready: boolean,
  onChange?: (view: InView) => void,
): void {
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready || !onChange) return;
    const check = () => {
      if (!map.getLayer(layerId)) return;
      const cells = map.queryRenderedFeatures({ layers: [layerId] });
      onChange(inViewOf(cells.map(cellOf)));
    };
    map.on("idle", check);
    return () => {
      map.off("idle", check);
    };
  }, [mapRef, layerId, ready, onChange]);
}
