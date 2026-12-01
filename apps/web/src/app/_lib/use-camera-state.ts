"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";

/** Where the camera is: how close, which way it faces, and how far it tilts. */
export type CameraState = { zoom: number; bearing: number; pitch: number };

const same = (a: CameraState | null, b: CameraState) =>
  a !== null &&
  a.zoom === b.zoom &&
  a.bearing === b.bearing &&
  a.pitch === b.pitch;

/**
 * The camera, kept as it moves, once the map is ready: rounded, so a pan
 * that changes none of it renders nothing.
 */
export function useCameraState(
  mapRef: RefObject<MapRef | null>,
  ready: boolean,
): CameraState | null {
  const [camera, setCamera] = useState<CameraState | null>(null);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready) return;
    const read = () => {
      const next = {
        zoom: Math.round(map.getZoom() * 100) / 100,
        bearing: Math.round(map.getBearing()),
        pitch: Math.round(map.getPitch()),
      };
      setCamera((current) => (same(current, next) ? current : next));
    };
    read();
    map.on("move", read);
    return () => {
      map.off("move", read);
    };
  }, [mapRef, ready]);
  return camera;
}
