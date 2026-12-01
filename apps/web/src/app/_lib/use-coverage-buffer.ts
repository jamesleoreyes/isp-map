"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import {
  backOf,
  type CoverageBuffer,
  copyIds,
  requestTiles,
  startBuffer,
  swapBuffer,
} from "./coverage-buffer";

/**
 * The two copies of the coverage source, for the tiles at `tiles`. A new
 * address loads into the copy out of sight while the one on show stays as it
 * was, and they trade places on the first frame Mapbox draws with every tile
 * in view loaded.
 */
export function useCoverageBuffer(
  mapRef: RefObject<MapRef | null>,
  tiles: string,
): CoverageBuffer {
  const [buffer, setBuffer] = useState(() => startBuffer(tiles));
  const [asked, setAsked] = useState(tiles);
  if (tiles !== asked) {
    setAsked(tiles);
    setBuffer(requestTiles(buffer, tiles));
  }

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !buffer.loading) return;
    const back = backOf(buffer);
    const { source } = copyIds(back);
    const wanted = buffer.tiles[back];
    // Mapbox asks for the tiles in view before it draws a frame, so a
    // source that is loaded when a frame is drawn has every one of them.
    const onRender = () => {
      if (!map.getSource(source) || !map.isSourceLoaded(source)) return;
      setBuffer((current) =>
        current.loading &&
        backOf(current) === back &&
        current.tiles[back] === wanted
          ? swapBuffer(current)
          : current,
      );
    };
    map.on("render", onRender);
    return () => {
      map.off("render", onRender);
    };
  }, [mapRef, buffer]);

  return buffer;
}
