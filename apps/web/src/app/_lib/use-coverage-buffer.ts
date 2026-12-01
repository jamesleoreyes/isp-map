"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import {
  backOf,
  type CoverageBuffer,
  copyIds,
  type Look,
  requestLook,
  sameLook,
  settleBuffer,
  startBuffer,
  swapBuffer,
} from "./coverage-buffer";
import { crossFadeCopies } from "./cross-fade";

/**
 * The two copies of the coverage source, for the look asked for: its tiles
 * and their coloring. A new look loads into the copy out of sight while the
 * one on show stays as it was. They trade places on the first frame Mapbox
 * draws with every tile in view loaded, fade from one to the other, and the
 * old one hides once the fade is over.
 */
export function useCoverageBuffer(
  mapRef: RefObject<MapRef | null>,
  look: Look,
): CoverageBuffer {
  const [buffer, setBuffer] = useState(() => startBuffer(look));
  const [asked, setAsked] = useState(look);
  if (!sameLook(look, asked)) {
    setAsked(look);
    setBuffer(requestLook(buffer, look));
  }

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !buffer.loading) return;
    const back = backOf(buffer);
    const { source } = copyIds(back);
    const wanted = buffer.looks[back];
    // Mapbox asks for the tiles in view before it draws a frame, so a
    // source that is loaded when a frame is drawn has every one of them.
    const onRender = () => {
      if (!map.getSource(source) || !map.isSourceLoaded(source)) return;
      setBuffer((current) =>
        current.loading &&
        backOf(current) === back &&
        current.looks[back] === wanted
          ? swapBuffer(current)
          : current,
      );
    };
    map.on("render", onRender);
    return () => {
      map.off("render", onRender);
    };
  }, [mapRef, buffer]);

  // A fade runs from the swap that starts it, and only a new swap restarts
  // it, not a look asked for meanwhile.
  const { front, fading } = buffer;
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !fading) return;
    return crossFadeCopies(map, front, () => setBuffer(settleBuffer));
  }, [mapRef, front, fading]);

  return buffer;
}
