"use client";

import { toastManager } from "@isp-map/ui/components/toast";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { showPoint } from "./camera";
import { panelCover } from "./cover";

/** A place on the map, as [longitude, latitude] in degrees. */
export type Point = { lng: number; lat: number };

/** Where finding someone stands: not asked, asking, or not to be had. */
export type Locating = "idle" | "locating" | "failed";

/** Why a location wasn't to be had. */
export type LocateFailure =
  | "denied"
  | "unavailable"
  | "timeout"
  | "unsupported"
  | "insecure";

/** What each failure says, and what to do about it. */
export const FAILURES: Record<LocateFailure, { title: string; hint: string }> =
  {
    denied: {
      title: "Location is blocked for this site",
      hint: "Allow it in your browser's site settings, then try again.",
    },
    unavailable: {
      title: "Your device couldn't find where you are",
      hint: "Check that location services are on, then try again.",
    },
    timeout: {
      title: "Finding you took too long",
      hint: "Try again in a moment.",
    },
    unsupported: {
      title: "This browser can't share where you are",
      hint: "Search for your address instead.",
    },
    insecure: {
      title: "Finding you needs a secure page",
      hint: "Open the site over https, then try again.",
    },
  };

// A failure that lasts until something changes says so until the next try;
// a passing one, for this long.
const LASTING: ReadonlySet<LocateFailure> = new Set([
  "denied",
  "unsupported",
  "insecure",
]);
const FAILED_MS = 4000;

/** Why the browser's ask failed, from its error's code. */
export function failureOf(code: number): LocateFailure {
  // GeolocationPositionError's PERMISSION_DENIED and TIMEOUT.
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}

/**
 * Finds where the visitor is, when they ask, with the browser's own
 * permission prompt. The point goes to `found` and nowhere else: it only
 * moves and marks the map. A failure goes to `failed`, with its reason.
 */
export function useLocate(
  found: (point: Point) => void,
  failed: (why: LocateFailure) => void,
) {
  const [state, setState] = useState<Locating>("idle");
  const [failure, setFailure] = useState<LocateFailure | null>(null);
  // The answer can come long after the ask, once a panel has opened, say,
  // so it goes to the handlers as they are then.
  const latest = useRef({ found, failed });
  useEffect(() => {
    latest.current = { found, failed };
  }, [found, failed]);
  const fail = useCallback((why: LocateFailure) => {
    setState("failed");
    setFailure(why);
    latest.current.failed(why);
  }, []);
  const locate = useCallback(() => {
    if (!window.isSecureContext || !("geolocation" in navigator)) {
      fail(window.isSecureContext ? "unsupported" : "insecure");
      return;
    }
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setState("idle");
        latest.current.found({ lng: coords.longitude, lat: coords.latitude });
      },
      (error) => fail(failureOf(error.code)),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [fail]);
  useEffect(() => {
    if (state !== "failed" || !failure || LASTING.has(failure)) return;
    const timer = setTimeout(() => setState("idle"), FAILED_MS);
    return () => clearTimeout(timer);
  }, [state, failure]);
  return { state, failure: state === "failed" ? failure : null, locate };
}

/** Says why the visitor couldn't be found, where a phone sees it too. */
function tellWhy(why: LocateFailure): void {
  const { title, hint } = FAILURES[why];
  toastManager.add({ type: "error", title, description: hint });
}

/**
 * Finding the visitor, for the toolbar and the search alike: the map goes
 * to them, clear of the cards, and marks them. The point is kept in memory
 * only, for the mark.
 */
export function useFindMe(
  mapRef: RefObject<MapRef | null>,
  wide: boolean,
  panelOpen: boolean,
) {
  const [you, setYou] = useState<Point | null>(null);
  const found = useCallback(
    (point: Point) => {
      const map = mapRef.current;
      if (map) showPoint(map, point, panelCover(map, wide, panelOpen));
      setYou(point);
    },
    [mapRef, wide, panelOpen],
  );
  const { state, failure, locate } = useLocate(found, tellWhy);
  return useMemo(
    () => ({ you, state, failure, locate }),
    [you, state, failure, locate],
  );
}

/** Finding the visitor, as the toolbar and the search use it. */
export type FindMe = ReturnType<typeof useFindMe>;
