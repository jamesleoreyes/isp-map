"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** A place on the map, as [longitude, latitude] in degrees. */
export type Point = { lng: number; lat: number };

/** Where finding someone stands: not asked, asking, or not to be had. */
export type Locating = "idle" | "locating" | "failed";

// How long the button says a location isn't to be had before it's ready again.
const FAILED_MS = 4000;

/**
 * Finds where the visitor is, when they ask, with the browser's own
 * permission prompt. The point goes to `found` and nowhere else: it only
 * moves and marks the map.
 */
export function useLocate(found: (point: Point) => void) {
  const [state, setState] = useState<Locating>("idle");
  // The answer can come long after the ask, once a panel has opened, say,
  // so it goes to `found` as it is then.
  const latest = useRef(found);
  useEffect(() => {
    latest.current = found;
  }, [found]);
  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState("failed");
      return;
    }
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setState("idle");
        latest.current({ lng: coords.longitude, lat: coords.latitude });
      },
      () => setState("failed"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);
  useEffect(() => {
    if (state !== "failed") return;
    const timer = setTimeout(() => setState("idle"), FAILED_MS);
    return () => clearTimeout(timer);
  }, [state]);
  return { state, locate };
}
