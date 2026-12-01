"use client";

import { type RefObject, useEffect, useEffectEvent } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { CELLS_LAYER } from "./coverage-buffer";
import { FLASH_MS, flashAt } from "./flash";
import { HOME_ZOOM } from "./homes";
import { cellOf } from "./use-cell-hover";

type MapInstance = ReturnType<MapRef["getMap"]>;
type Point = { lng: number; lat: number };

const NOTHING = () => {};

/**
 * Flashes the hexagon under a place the map has just been sent to, as soon
 * as the camera has landed and the hexagon is drawn, so the eye finds it
 * among the rest. Only a place newly picked flashes: not one kept through a
 * change of filter. Nor does one at street zoom, where a hexagon fills the
 * view and the house numbers show the way.
 */
export function useArrivalFlash(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
  place: Point | null,
  front: { source: string; fill: string },
) {
  // Starts the flash on the copy of the cells on show, and returns what
  // stops it, or null while the place's hexagon isn't drawn yet.
  const start = useEffectEvent((map: MapInstance, at: Point) => {
    if (map.getZoom() >= HOME_ZOOM) return NOTHING;
    if (!map.getLayer(front.fill)) return null;
    const point = map.project([at.lng, at.lat]);
    const [feature] = map.queryRenderedFeatures(point, {
      layers: [front.fill],
    });
    // The cells' ids are their h3 indexes (coverage-layers.tsx).
    const cell = cellOf(feature);
    if (!cell) return null;
    const target = {
      source: front.source,
      sourceLayer: CELLS_LAYER,
      id: cell.h3,
    };
    const begun = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const ms = now - begun;
      map.setFeatureState(target, { flash: flashAt(ms) });
      frame = ms < FLASH_MS ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      if (map.getSource(front.source)) map.removeFeatureState(target, "flash");
    };
  });
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready || !place) return;
    let stop: (() => void) | null = null;
    // It starts with the first frame the map draws once the camera has
    // stopped that has the place's hexagon in it, without waiting for the
    // rest of the map, and gives up once the map has nothing more to draw.
    const tryStart = () => {
      if (!stop && !map.isMoving()) stop = start(map, place);
    };
    const lastTry = () => {
      tryStart();
      map.off("render", tryStart);
      map.off("idle", lastTry);
    };
    map.on("render", tryStart);
    map.on("idle", lastTry);
    tryStart();
    return () => {
      map.off("render", tryStart);
      map.off("idle", lastTry);
      stop?.();
    };
  }, [mapRef, ready, place]);
}
