"use client";

import { type RefObject, useCallback, useRef, useState } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import { HOME_ZOOM, type Home, homeNear, REACH, sameHome } from "./homes";

/**
 * The house number under the pointer at street zoom, which the map marks
 * and a click picks. The pointer turns to a hand over one; away from one
 * it's the map's own, for dragging. Below street zoom the hexagons have
 * the pointer, so this leaves the cursor to them.
 */
export function useHomeHover(mapRef: RefObject<MapRef | null>) {
  const [home, setHome] = useState<Home | null>(null);
  const shown = useRef<Home | null>(null);
  const show = useCallback(
    (next: Home | null) => {
      if (sameHome(shown.current, next)) return;
      const map = mapRef.current?.getMap();
      const owned = next !== null || (map?.getZoom() ?? 0) >= HOME_ZOOM;
      if (map && owned) map.getCanvas().style.cursor = next ? "pointer" : "";
      shown.current = next;
      setHome(next);
    },
    [mapRef],
  );
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      const map = mapRef.current?.getMap();
      show(map ? homeNear(map, event.point, REACH.hover) : null);
    },
    [mapRef, show],
  );
  const onMouseLeave = useCallback(() => show(null), [show]);
  return { home, onMouseMove, onMouseLeave };
}
