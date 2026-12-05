"use client";

import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import { HOME_ZOOM } from "./homes";
import { type HoveredCell, useCellHover } from "./use-cell-hover";
import { useHomeHover } from "./use-home-hover";
import { type ClickHandlers, useMapClick } from "./use-map-click";
import { COARSE, useMediaQuery } from "./use-media-query";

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
 * A touch screen has nothing to hover with, so there the hexagon outlined
 * and named is the one the map aims at instead, through `aimAt`
 * (use-cell-aim.ts), once the map is ready; it's null elsewhere.
 */
export function useMapPointer(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
  front: { source: string; fill: string; tiles: string },
  { onHover, ...clicks }: Handlers,
) {
  const street = useStreetZoom(mapRef, ready);
  const aiming = useMediaQuery(COARSE);
  const cells = useCellHover(mapRef, ready, front, onHover);
  const homes = useHomeHover(mapRef);
  const { onMouseMove: overCell, onMouseLeave: offCells } = cells;
  const { onMouseMove: overHome, onMouseLeave: offHomes } = homes;
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      if (!aiming) overCell(event);
      overHome(event);
    },
    [aiming, overCell, overHome],
  );
  const onMouseLeave = useCallback(() => {
    if (!aiming) offCells();
    offHomes();
  }, [aiming, offCells, offHomes]);
  const onClick = useMapClick(mapRef, front, clicks);
  return {
    street,
    home: homes.home,
    aimAt: aiming && ready ? cells.aimAt : null,
    // mouseout fires on canvas exit even when the pointer was over an empty tile.
    handlers: { onMouseMove, onMouseOut: onMouseLeave, onClick },
  };
}
