"use client";

import { useCallback, useSyncExternalStore } from "react";

const DARK = "(prefers-color-scheme: dark)";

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

/** The scheme the system asks for, which theme.css's tokens follow. */
export function useColorScheme(): "light" | "dark" {
  return useMediaQuery(DARK) ? "dark" : "light";
}
