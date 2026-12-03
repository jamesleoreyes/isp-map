"use client";

import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { roomsOver } from "./cover";
import { fitPlaces, type Shape } from "./fit-places";
import type { Compared } from "./use-compared";

/** The places that have a point on the map yet, as the fit takes them. */
function shapesOf(places: readonly Compared[]): Shape[] {
  return places.flatMap(({ point, boundary }) =>
    point ? [{ point, boundary }] : [],
  );
}

/** What the fit follows: each place by its letter and key, and whether it has a point yet. */
function keyOf(places: readonly Compared[]): string {
  return places
    .map(({ letter, pin, point }) => `${letter}:${pin.key}:${point ? 1 : 0}`)
    .join("\n");
}

/**
 * Keeps the places compared in view, clear of the panel and the cards: as
 * comparing starts, as a place joins, is swapped in or taken out, or waits
 * to be, and as a hexagon's middle comes in. Lighting a place up, or a new
 * filter, moves nothing. It fits once the page has drawn the change, so
 * the panel is measured at its new size. It gives back a way to bring one
 * place into view, as its tab opens.
 */
export function useFitCompared(
  mapRef: RefObject<MapRef | null>,
  wide: boolean,
  active: boolean,
  places: readonly Compared[],
) {
  const kept = useRef(places);
  useLayoutEffect(() => {
    kept.current = places;
  });
  const key = active ? keyOf(places) : "";
  useLayoutEffect(() => {
    const map = mapRef.current;
    if (!map || key === "") return;
    fitPlaces(map, shapesOf(kept.current), roomsOver(map, wide));
  }, [mapRef, wide, key]);
  return useCallback(
    (pinKey: string) => {
      const map = mapRef.current;
      const one = kept.current.filter((place) => place.pin.key === pinKey);
      if (map) fitPlaces(map, shapesOf(one), roomsOver(map, wide));
    },
    [mapRef, wide],
  );
}
