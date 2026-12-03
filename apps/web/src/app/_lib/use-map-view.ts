"use client";

import { debounce, parseAsString, useQueryState } from "nuqs";
import { type RefObject, useCallback, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import {
  type At,
  DEFAULT_AT,
  formatAt,
  parseAt,
  sameView,
  type View,
  viewOf,
} from "./view";

// The address takes the view once the map has been still this long, so a
// run of wheel notches or drags writes it once, not once a move: browsers
// limit how often a page may rewrite its address.
const WRITE_AT = { limitUrlUpdates: debounce(400) };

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
  const onMoveEnd = useCallback(
    (byHand: boolean) => {
      const map = mapRef.current;
      const next = map && viewOf(map);
      if (!map || !next) return;
      setView((current) => (sameView(current, next) ? current : next));
      if (byHand) {
        const { lat, lng } = map.getCenter();
        void setAt(formatAt({ lat, lng, zoom: map.getZoom() }), WRITE_AT);
      }
    },
    [mapRef, setAt],
  );
  return { initial, view, onMoveEnd };
}
