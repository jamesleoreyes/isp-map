"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";

// A load quicker than this shows nothing, so only a slow one says so.
const DELAY_MS = 300;

/**
 * Whether the map is still fetching what it draws, once the map is ready:
 * tiles for a new view, or for a new filter in the copy out of sight. It
 * says so only once a load has lasted DELAY_MS, and stops as soon as the
 * map has drawn everything it asked for.
 */
export function useMapBusy(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
): boolean {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loading = () => {
      timer ??= setTimeout(() => setBusy(true), DELAY_MS);
    };
    const idle = () => {
      clearTimeout(timer);
      timer = undefined;
      setBusy(false);
    };
    map.on("dataloading", loading);
    map.on("idle", idle);
    return () => {
      clearTimeout(timer);
      map.off("dataloading", loading);
      map.off("idle", idle);
    };
  }, [mapRef, ready]);
  return busy;
}
