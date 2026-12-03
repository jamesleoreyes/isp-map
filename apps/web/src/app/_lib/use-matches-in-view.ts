"use client";

import { type RefObject, useEffect } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { type InView, inViewOf, sameInView } from "./in-view";
import { cellOf } from "./use-cell-hover";

/**
 * Reports what's in view: whether any home there matches the filter, and
 * how many homes there are and match, as each cell's tile says. It reads
 * the cells as the map settles, but only once something drawn has changed:
 * the map has moved, the copy on show has new tiles, or the copies have
 * traded places. A settle after a repaint that drew no new cells, as a
 * hover's, reads nothing, and a reading that says what the last one said
 * isn't reported.
 */
export function useMatchesInView(
  mapRef: RefObject<MapRef | null>,
  front: { fill: string; source: string },
  ready: boolean,
  onChange?: (view: InView) => void,
): void {
  const { fill, source } = front;
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready || !onChange) return;
    // Whether the cells have changed since they were last read: a copy
    // just put on show has never been read.
    let stale = true;
    let last: InView | null = null;
    const touch = () => {
      stale = true;
    };
    const onTile = (event: { sourceId?: string; tile?: unknown }) => {
      if (event.sourceId === source && event.tile) stale = true;
    };
    const check = () => {
      if (!stale || !map.getLayer(fill)) return;
      stale = false;
      const cells = map.queryRenderedFeatures({ layers: [fill] });
      const next = inViewOf(cells.map(cellOf));
      if (last && sameInView(last, next)) return;
      last = next;
      onChange(next);
    };
    map.on("moveend", touch);
    map.on("sourcedata", onTile);
    map.on("idle", check);
    return () => {
      map.off("moveend", touch);
      map.off("sourcedata", onTile);
      map.off("idle", check);
    };
  }, [mapRef, fill, source, ready, onChange]);
}
