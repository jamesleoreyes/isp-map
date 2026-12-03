"use client";

import { type RefObject, useCallback, useLayoutEffect } from "react";
import type { MapRef } from "react-map-gl/mapbox";

/** A camera move, made once it's given the map. */
export type Move = (map: MapRef) => void;

/**
 * A camera move held until the page has drawn the change that called for
 * it, such as the panel a pick opens, which the move measures to keep the
 * pick clear of. Only the last move held is made.
 */
export function createHeldMove() {
  let pending: Move | null = null;
  return {
    hold(move: Move | null) {
      pending = move;
    },
    run(map: MapRef | null) {
      if (!map || !pending) return;
      const move = pending;
      pending = null;
      move(map);
    },
  };
}

/**
 * Makes the move held, once the page has drawn the change that held it,
 * before it's painted. It's declared after whatever lays the page out, so
 * the move measures the page as it's about to be shown.
 */
export function useHeldMoves(
  mapRef: RefObject<MapRef | null>,
  held: ReturnType<typeof createHeldMove>,
) {
  const run = useCallback(() => held.run(mapRef.current), [held, mapRef]);
  useLayoutEffect(run);
  // The map can mount after the layout that opened the panel.
  return run;
}
