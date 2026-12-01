"use client";

import { type RefObject, useCallback, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { sameView, type View, viewOf } from "./view";

/** The map's view, snapped, kept as it moves; give onMoveEnd to the map. */
export function useMapView(mapRef: RefObject<MapRef | null>) {
  const [view, setView] = useState<View | null>(null);
  const onMoveEnd = useCallback(() => {
    const map = mapRef.current;
    const next = map && viewOf(map);
    if (next) setView((current) => (sameView(current, next) ? current : next));
  }, [mapRef]);
  return { view, onMoveEnd };
}
