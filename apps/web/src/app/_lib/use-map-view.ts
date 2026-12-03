"use client";

import { parseAsString, useQueryState } from "nuqs";
import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { createPendingView } from "./pending-view";
import {
  type At,
  DEFAULT_AT,
  formatAt,
  parseAt,
  sameView,
  type View,
  viewOf,
} from "./view";

/**
 * The map's view: where it opens, from the page's address; what it shows,
 * snapped, as it moves; and the address kept in step with the moves people
 * make. The site's own camera moves, to a searched address or out from under
 * a panel, are never written there.
 */
export function useMapView(mapRef: RefObject<MapRef | null>) {
  const [at, setAt] = useQueryState("at", parseAsString);
  const [initial] = useState<At>(() => parseAt(at) ?? DEFAULT_AT);
  const [view, setView] = useState<View | null>(null);
  const [pending] = useState(createPendingView);
  useEffect(() => {
    window.addEventListener("popstate", pending.reset);
    return () => {
      window.removeEventListener("popstate", pending.reset);
      pending.reset();
    };
  }, [pending]);
  const onMoveEnd = useCallback(
    (byHand: boolean) => {
      const map = mapRef.current;
      const next = map && viewOf(map);
      if (!map || !next) return;
      setView((current) => (sameView(current, next) ? current : next));
      const handView = byHand
        ? formatAt({ ...map.getCenter(), zoom: map.getZoom() })
        : null;
      pending.settle(handView, setAt);
    },
    [mapRef, pending, setAt],
  );
  return {
    initial,
    view,
    onMoveEnd,
    onMoveStart: pending.pause,
    shareUrl: pending.shareUrl,
  };
}
