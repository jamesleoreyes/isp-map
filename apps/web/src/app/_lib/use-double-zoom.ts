"use client";

import { type RefObject, useCallback } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { type Bounds, type ByHand, zoomAt } from "./camera";
import { panelCover } from "./cover";

/**
 * What a double click or tap does: zooms in on the hexagon it's on, clear
 * of the cards, or steps in or out around the point (camera.ts's zoomAt).
 */
export function useDoubleZoom(mapRef: RefObject<MapRef | null>, wide: boolean) {
  return useCallback(
    (
      at: { lng: number; lat: number },
      bounds: Bounds | null,
      out: boolean,
      byHand: ByHand,
    ) => {
      const map = mapRef.current;
      if (map) zoomAt(map, at, panelCover(map, wide), bounds, out, byHand);
    },
    [mapRef, wide],
  );
}
