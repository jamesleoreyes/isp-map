"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { restyleBasemap } from "./basemap";
import {
  loadSheet,
  recolorBasemap,
  type Sheet,
  sheetFor,
} from "./basemap-scheme";
import { readBasemapColors } from "./map-colors";
import type { Scheme } from "./use-theme";

/**
 * Keeps the basemap in the page's scheme. The map was made in `first`'s
 * style, and each change of scheme recolors it in place, as the page
 * changes: in a layout effect, so in the same commit as the page's colors.
 * The style it needs is fetched when the visitor opens the choice of
 * scheme (loadSheets), or else when the change comes, and until it's in,
 * the map keeps its colors.
 */
export function useBasemapScheme(
  mapRef: RefObject<MapRef | null>,
  { loaded, scheme, first }: { loaded: boolean; scheme: Scheme; first: Scheme },
): void {
  const drawn = useRef(first);
  useLayoutEffect(() => {
    const map = mapRef.current?.getMap();
    if (!loaded || !map || drawn.current === scheme) return;
    let current = true;
    const recolor = (to: Sheet | null) => {
      if (!current || !to) return;
      const from = sheetFor(drawn.current);
      recolorBasemap(map, { to, from }, () =>
        restyleBasemap(map, readBasemapColors()),
      );
      drawn.current = scheme;
    };
    const ready = sheetFor(scheme);
    if (ready) recolor(ready);
    else void loadSheet(scheme).then(recolor);
    return () => {
      current = false;
    };
  }, [mapRef, loaded, scheme]);
}
