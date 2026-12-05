"use client";

import { type RefObject, useLayoutEffect } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { HOME_ZOOM } from "./homes";
import { cellAt } from "./use-cell-hover";

const HOVER_DELAY = 250;

/** Only a real mouse at rest over a cell can start speculative work. */
export function useHoverPrefetch(
  mapRef: RefObject<MapRef | null>,
  fill: string,
  start: ((h3: string) => void) | undefined,
) {
  useLayoutEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !start) return;
    const canvas = map.getCanvas();
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => clearTimeout(timer);
    const move = (event: PointerEvent) => {
      cancel();
      if (
        event.pointerType !== "mouse" ||
        event.buttons ||
        map.isMoving() ||
        map.getZoom() >= HOME_ZOOM
      )
        return;
      const point = { x: event.offsetX, y: event.offsetY };
      timer = setTimeout(() => {
        if (document.hidden || map.isMoving()) return;
        const cell = cellAt(map, fill, point);
        if (cell) start(cell.h3);
      }, HOVER_DELAY);
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", cancel);
    canvas.addEventListener("pointerdown", cancel);
    map.on("movestart", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      cancel();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", cancel);
      canvas.removeEventListener("pointerdown", cancel);
      map.off("movestart", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [mapRef, fill, start]);
}
