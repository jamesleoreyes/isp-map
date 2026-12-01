"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { cellQuery } from "./api";
import { panelCover, reveal, showPlace } from "./camera";
import type { Suggestion } from "./geocode";

/** What a panel is open for: an address someone picked, or a hexagon they clicked. */
export type Selection =
  | { kind: "place"; place: Suggestion }
  | { kind: "cell"; h3: string }
  | null;

/**
 * The open panel's subject, and the cell's answer when it is a cell. The
 * answer stays on screen while a changed filter loads, but not when another
 * cell is picked. What's picked is kept clear of the panel, and Escape
 * closes it.
 */
export function useSelection(
  mapRef: RefObject<MapRef | null>,
  vintage: string | undefined,
  filter: Filter,
  wide: boolean,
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
      const map = mapRef.current;
      if (map) showPlace(map, place, panelCover(map, wide));
      setSelection(place.isAddress ? { kind: "place", place } : null);
    },
    [mapRef, wide],
  );
  const pickCell = useCallback(
    (picked: string | null, at?: { lng: number; lat: number }) => {
      const map = mapRef.current;
      if (picked && at && map) reveal(map, at, panelCover(map, wide));
      setSelection((current) => {
        if (picked) return { kind: "cell", h3: picked };
        return current?.kind === "cell" ? null : current;
      });
    },
    [mapRef, wide],
  );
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
