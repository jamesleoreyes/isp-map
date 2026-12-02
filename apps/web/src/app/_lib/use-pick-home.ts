"use client";

import { useCallback } from "react";
import { placeAt } from "./geocode";
import type { Home } from "./homes";
import type { useSelection } from "./use-selection";

type Picked = Pick<
  ReturnType<typeof useSelection>,
  "pickPlace" | "startLookup"
>;

/**
 * Picks the home whose house number someone clicked: Mapbox's geocoder
 * names its address, and its panel opens as a searched address's does,
 * without the camera flying. Another click, or any pick or close before
 * the address comes back, calls it off.
 */
export function usePickHome({ pickPlace, startLookup }: Picked) {
  return useCallback(
    (home: Home) => {
      const signal = startLookup();
      void placeAt(home, "address", signal)
        .catch(() => null)
        .then((place) => {
          if (!signal.aborted && place?.kind === "address") {
            pickPlace(place, { fly: false });
          }
        });
    },
    [pickPlace, startLookup],
  );
}
