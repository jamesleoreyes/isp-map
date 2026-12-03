"use client";

import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/mapbox";

/** A camera move, made once it's given the map. */
export type Move = (map: MapRef) => void;

/**
 * A camera move held until the page has drawn the change that called for
 * it, such as the panel a pick opens, which the move measures to keep the
 * pick clear of. Only the last move held is made.
 */
export function useHeldMove() {
  const held = useRef<Move | null>(null);
  const hold = useCallback((move: Move) => {
    held.current = move;
  }, []);
  return { held, hold };
}

/**
 * Makes the move held, once the page has drawn the change that held it,
 * before it's painted. It's declared after whatever lays the page out, so
 * the move measures the page as it's about to be shown.
 */
export function useHeldMoves(
  mapRef: RefObject<MapRef | null>,
  held: RefObject<Move | null>,
) {
  useLayoutEffect(() => {
    const move = held.current;
    held.current = null;
    const map = mapRef.current;
    if (move && map) move(map);
  });
}
