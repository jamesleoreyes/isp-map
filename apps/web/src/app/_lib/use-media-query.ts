"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Tailwind's lg: wide enough for the filters and a panel beside the map. */
export const WIDE = "(min-width: 64rem)";

/** Narrower than that, where the filters open in a sheet. */
export const NARROW = "not all and (min-width: 64rem)";

/**
 * Wide enough to set places compared side by side, each in a panel as wide
 * as it is on its own, between the filters and the screen's edge: two of
 * them, and the slot for a third.
 */
export const ROOMY = "(min-width: 90rem)";

/** A touch screen, where a finger is the pointer: there's nothing to hover with. */
export const COARSE = "(pointer: coarse)";

/**
 * Whether a media query matches, kept current as it changes. The server and
 * the first render in the browser say no, so the page they draw agrees.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
