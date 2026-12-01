"use client";

import { useCallback, useRef } from "react";
import { placeAt } from "./geocode";
import type { Home } from "./homes";
import type { useSelection } from "./use-selection";

type Picked = Pick<ReturnType<typeof useSelection>, "pickPlace">;

/**
 * Picks the home whose house number someone clicked: Mapbox's geocoder
 * names its address, and its panel opens as a searched address's does,
 * without the camera flying. Only the latest click counts.
 */
export function usePickHome({ pickPlace }: Picked) {
  const latest = useRef(0);
  return useCallback(
    (home: Home) => {
      latest.current += 1;
      const click = latest.current;
      void placeAt(home, "address")
        .catch(() => null)
        .then((place) => {
          if (click === latest.current && place?.isAddress) {
            pickPlace(place, { fly: false });
          }
        });
    },
    [pickPlace],
  );
}
