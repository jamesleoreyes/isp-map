"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { cellQuery } from "./api";
import type { Suggestion } from "./geocode";

/** What a panel is open for: an address someone picked, or a hexagon they clicked. */
export type Selection =
  | { kind: "place"; place: Suggestion }
  | { kind: "cell"; h3: string }
  | null;

/** Moves the map to a picked place: close in on an address, or fit an area. */
function showPlace(map: MapRef | null, place: Suggestion): void {
  if (!map) return;
  if (place.isAddress) {
    map.flyTo({
      center: [place.lng, place.lat],
      zoom: Math.max(map.getZoom(), 14),
    });
  } else if (place.bbox) {
    const [west, south, east, north] = place.bbox;
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 48, maxZoom: 13 },
    );
  } else {
    map.flyTo({ center: [place.lng, place.lat], zoom: 12 });
  }
}

/**
 * The open panel's subject, and the cell's answer when it is a cell. The
 * answer stays on screen while a changed filter loads, but not when another
 * cell is picked. Escape closes the panel.
 */
export function useSelection(
  mapRef: RefObject<MapRef | null>,
  vintage: string | undefined,
  filter: Filter,
) {
  const [selection, setSelection] = useState<Selection>(null);
  const h3 = selection?.kind === "cell" ? selection.h3 : "";
  const cell = useQuery({
    ...cellQuery(vintage ?? "", h3, filter),
    enabled: !!vintage && h3 !== "",
    placeholderData: (previous, query) =>
      query?.queryKey[2] === h3 ? previous : undefined,
  });

  const pickPlace = useCallback(
    (place: Suggestion) => {
      showPlace(mapRef.current, place);
      setSelection(place.isAddress ? { kind: "place", place } : null);
    },
    [mapRef],
  );
  const pickCell = useCallback((picked: string | null) => {
    setSelection((current) => {
      if (picked) return { kind: "cell", h3: picked };
      return current?.kind === "cell" ? null : current;
    });
  }, []);
  const close = useCallback(() => setSelection(null), []);

  useEffect(() => {
    if (!selection) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection, close]);

  return { selection, cell, pickPlace, pickCell, close };
}
