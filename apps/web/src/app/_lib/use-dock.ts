"use client";

import { type RefObject, useLayoutEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { createDock } from "./dock";

const STILL = "(prefers-reduced-motion: reduce)";

/**
 * Lays out the panel beside the map at `width` rem, and the map beside it,
 * as the width changes (dock.ts). It does so as the page is drawn, before
 * it's painted, so whatever measures the panel after, as what the panel
 * holds and the camera do, finds it at its new width: what calls it comes
 * before them in the page (map-app.tsx).
 */
export function useDock({
  rootRef,
  mapRef,
  width,
}: {
  rootRef: RefObject<HTMLElement | null>;
  mapRef: RefObject<MapRef | null>;
  width: number;
}) {
  const [dock] = useState(createDock);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    dock.to(width, {
      root,
      aside: root.querySelector<HTMLElement>("[data-slot=side-panel]"),
      toolbar: root.querySelector<HTMLElement>("[data-slot=map-toolbar]"),
      map: mapRef.current,
      still: window.matchMedia(STILL).matches,
    });
  }, [dock, rootRef, mapRef, width]);
}
