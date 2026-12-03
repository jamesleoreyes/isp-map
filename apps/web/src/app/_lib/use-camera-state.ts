"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { ZOOM_LIMITS } from "./camera.ts";

/**
 * The camera as the toolbar shows it: whether it can zoom out or in any
 * further, and which way it faces and how far it tilts, to the degree.
 */
export type CameraState = {
  atMin: boolean;
  atMax: boolean;
  bearing: number;
  pitch: number;
};

/** The camera as the toolbar shows it, from the map's own numbers. */
export function cameraState(
  zoom: number,
  bearing: number,
  pitch: number,
): CameraState {
  return {
    atMin: zoom <= ZOOM_LIMITS.min,
    atMax: zoom >= ZOOM_LIMITS.max,
    bearing: Math.round(bearing),
    pitch: Math.round(pitch),
  };
}

export function sameCamera(a: CameraState | null, b: CameraState): boolean {
  return (
    a !== null &&
    a.atMin === b.atMin &&
    a.atMax === b.atMax &&
    a.bearing === b.bearing &&
    a.pitch === b.pitch
  );
}

/**
 * The camera, kept as it moves, once the map is ready, as the toolbar
 * shows it, so a pan or a zoom that changes none of it renders nothing:
 * the toolbar draws again at the ends of the zoom, and as the map turns
 * or tilts by a degree.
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
      const next = cameraState(map.getZoom(), map.getBearing(), map.getPitch());
      setCamera((current) => (sameCamera(current, next) ? current : next));
    };
    read();
    map.on("move", read);
    return () => {
      map.off("move", read);
    };
  }, [mapRef, ready]);
  return camera;
}
