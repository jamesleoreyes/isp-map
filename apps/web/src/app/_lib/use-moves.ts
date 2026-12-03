"use client";

import { useCallback, useRef } from "react";
import type { ViewStateChangeEvent } from "react-map-gl/mapbox";

// A wheel's first turn can start its zoom a moment later, with no event:
// Mapbox's scroll zoom waits 40 ms to tell a mouse's wheel from a trackpad.
const WHEEL_MS = 200;

/**
 * Whether the event a move came with was someone's hand on the map: a
 * drag, a pinch, a wheel, a key. Mapbox passes on a resize of the window
 * too, which moves nothing by hand. The site's own moves come with none.
 */
export function fromHand(original: unknown): boolean {
  return original instanceof Event && original.type !== "resize";
}

/** Whether a move that came with no event began as a wheel turned the map. */
export function afterWheel(startedAt: number, wheeledAt: number): boolean {
  return startedAt - wheeledAt >= 0 && startedAt - wheeledAt < WHEEL_MS;
}

const originalOf = (event: ViewStateChangeEvent) =>
  "originalEvent" in event ? event.originalEvent : undefined;

/**
 * The map's load and its moves' ends, as the page takes them: whether each
 * move was by hand, as a drag's, a pinch's or a wheel's is, or the site's
 * own, which the page's address never follows.
 */
export function useMoves(
  onLoad: () => void,
  pauseViewWrite: () => void,
  onMoveEnd?: (byHand: boolean) => void,
) {
  const wheeled = useRef(Number.NEGATIVE_INFINITY);
  const byHand = useRef(false);
  const onWheel = useCallback(() => {
    wheeled.current = performance.now();
  }, []);
  const onMoveStart = useCallback(
    (event: ViewStateChangeEvent) => {
      pauseViewWrite();
      byHand.current =
        fromHand(originalOf(event)) ||
        afterWheel(performance.now(), wheeled.current);
    },
    [pauseViewWrite],
  );
  const onLoaded = useCallback(() => {
    onLoad();
    onMoveEnd?.(false);
  }, [onLoad, onMoveEnd]);
  const onMoved = useCallback(
    (event: ViewStateChangeEvent) => {
      onMoveEnd?.(byHand.current || fromHand(originalOf(event)));
      byHand.current = false;
    },
    [onMoveEnd],
  );
  return { onLoaded, onWheel, onMoveStart, onMoved };
}
