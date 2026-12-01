"use client";

import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import { HOME_ZOOM } from "./homes";
import { type HoveredCell, useCellHover } from "./use-cell-hover";
import { useHomeHover } from "./use-home-hover";
import { type ClickHandlers, useMapClick } from "./use-map-click";

/** Whether the map is at street zoom, kept as it zooms, once it's ready. */
function useStreetZoom(mapRef: RefObject<MapRef | null>, ready: boolean) {
  const [street, setStreet] = useState(false);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready) return;
    const check = () => setStreet(map.getZoom() >= HOME_ZOOM);
    check();
    map.on("zoom", check);
    return () => {
      map.off("zoom", check);
    };
  }, [mapRef, ready]);
  return street;
}

type Handlers = ClickHandlers & {
  onHover: (cell: HoveredCell | null) => void;
};

/**
 * The pointer over the map. Below street zoom it's on the hexagons: the
 * one it's over, and a click on one or on none. At street zoom it's on the
 * house numbers instead: the one it's near, marked, and a click on it. A
 * click there away from any number does nothing, so dragging the map never
 * picks a home by accident. Clicking twice zooms in (use-map-click.ts).
 */
export function useMapPointer(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
  source: string,
  { onHover, ...clicks }: Handlers,
) {
  const street = useStreetZoom(mapRef, ready);
  const cells = useCellHover(mapRef, source, onHover);
  const homes = useHomeHover(mapRef);
  const { onMouseMove: overCell, onMouseLeave: offCells } = cells;
  const { onMouseMove: overHome, onMouseLeave: offHomes } = homes;
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      overCell(event);
      overHome(event);
    },
    [overCell, overHome],
  );
  const onMouseLeave = useCallback(() => {
    offCells();
    offHomes();
  }, [offCells, offHomes]);
  const onClick = useMapClick(mapRef, source, clicks);
  return {
    street,
    home: homes.home,
    handlers: { onMouseMove, onMouseLeave, onClick },
  };
}
