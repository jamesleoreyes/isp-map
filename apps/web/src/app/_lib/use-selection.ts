"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { cellQuery } from "./api";
import { panelCover, reveal, showPlace } from "./camera";
import type { Suggestion } from "./geocode";
import { pendingLookup } from "./pending-lookup";

/** What a panel is open for: an address someone picked, or a hexagon they clicked. */
export type Selection =
  | { kind: "place"; place: Suggestion }
  | { kind: "cell"; h3: string }
  | null;

/**
 * What's picked, and whether a cell's panel was already open when it was:
 * then the last cell's answer stays on screen while the new one loads.
 */
type Picked = { selection: Selection; fromCell: boolean };

/** While a panel is open, Escape closes it, unless something inside already took the key. */
function useEscapeCloses(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);
}

/**
 * The open panel's subject, and the cell's answer when it is a cell. The
 * last answer stays on screen while a changed filter or another cell loads,
 * but a panel opening anew starts from its loading state. What's picked is
 * kept clear of the panel, and Escape closes it. A pick still waiting on a
 * lookup, such as a clicked house number's address, is called off by any
 * pick or close made before its answer comes.
 */
export function useSelection(
  mapRef: RefObject<MapRef | null>,
  vintage: string | undefined,
  filter: Filter,
  wide: boolean,
) {
  const [{ selection, fromCell }, setPicked] = useState<Picked>({
    selection: null,
    fromCell: false,
  });
  const [lookup] = useState(pendingLookup);
  const h3 = selection?.kind === "cell" ? selection.h3 : "";
  const cell = useQuery({
    ...cellQuery(vintage ?? "", h3, filter),
    enabled: !!vintage && h3 !== "",
    placeholderData: (previous, query) =>
      fromCell || query?.queryKey[2] === h3 ? previous : undefined,
  });

  // A home picked on the map is already in view, so the camera only clears
  // it of the panel; a searched place is flown to.
  const pickPlace = useCallback(
    (place: Suggestion, { fly = true }: { fly?: boolean } = {}) => {
      lookup.callOff();
      const map = mapRef.current;
      const cover = map ? panelCover(map, wide) : null;
      if (map && cover && fly) showPlace(map, place, cover);
      else if (map && cover) reveal(map, place, cover);
      setPicked({
        selection: place.isAddress ? { kind: "place", place } : null,
        fromCell: false,
      });
    },
    [mapRef, wide, lookup],
  );
  const pickCell = useCallback(
    (picked: string | null, at?: { lng: number; lat: number }) => {
      lookup.callOff();
      const map = mapRef.current;
      if (picked && at && map) reveal(map, at, panelCover(map, wide));
      setPicked((current) => {
        const wasCell = current.selection?.kind === "cell";
        if (picked) {
          return { selection: { kind: "cell", h3: picked }, fromCell: wasCell };
        }
        return wasCell ? { selection: null, fromCell: false } : current;
      });
    },
    [mapRef, wide, lookup],
  );
  const close = useCallback(() => {
    lookup.callOff();
    setPicked({ selection: null, fromCell: false });
  }, [lookup]);
  useEscapeCloses(selection !== null, close);

  return {
    selection,
    cell,
    pickPlace,
    pickCell,
    close,
    startLookup: lookup.start,
  };
}
