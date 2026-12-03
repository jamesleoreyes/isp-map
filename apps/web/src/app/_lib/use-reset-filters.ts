"use client";

import {
  changedFilterParams,
  DEFAULT_FILTER,
  type Filter,
} from "@isp-map/core";
import { toastManager } from "@isp-map/ui/components/toast";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ColorBy } from "./map-colors";
import { DEFAULT_COLOR_BY } from "./use-color-by";
import { useMaxPrice } from "./use-max-price";

/** How many of the filters differ from how the map opens, and how to put them back. */
export type FilterReset = {
  changed: boolean;
  count: number;
  onReset: () => void;
};

// Long enough to read it and reach for Undo; hovering it holds it open.
const UNDO_MS = 6000;

/**
 * Offers to put back what a reset cleared. The filters replace the page's
 * history entry rather than add one, so Back can't. The offer goes once
 * anything changes the filters again, Undo included.
 */
function useUndo(changed: boolean) {
  const offer = useRef<string | null>(null);
  useEffect(() => {
    if (!changed || !offer.current) return;
    toastManager.close(offer.current);
    offer.current = null;
  }, [changed]);
  return useCallback((undo: () => void) => {
    offer.current = toastManager.add({
      title: "Filters reset",
      timeout: UNDO_MS,
      actionProps: { children: "Undo", onClick: undo },
    });
  }, []);
}

/**
 * The filters back to how the map opens: the filter itself, the price
 * limit, and what the colors stand for. What was searched, what's picked
 * and where the map is all stay as they are. A toast offers to undo it.
 */
export function useResetFilters({
  filter,
  setFilter,
  colorBy,
  setColorBy,
}: {
  filter: Filter;
  setFilter: (next: Filter) => void;
  colorBy: ColorBy;
  setColorBy: (next: ColorBy | null) => unknown;
}): FilterReset {
  const [limit, setLimit] = useMaxPrice();
  // Each speed, the connection types, low latency, the providers, the
  // price limit and the coloring count once.
  const count =
    changedFilterParams(filter).length +
    (limit === null ? 0 : 1) +
    (colorBy === DEFAULT_COLOR_BY ? 0 : 1);
  const offerUndo = useUndo(count > 0);
  const onReset = useCallback(() => {
    if (count === 0) return;
    setFilter({ ...DEFAULT_FILTER });
    void setLimit(null);
    void setColorBy(null);
    offerUndo(() => {
      setFilter(filter);
      void setLimit(limit);
      void setColorBy(colorBy === DEFAULT_COLOR_BY ? null : colorBy);
    });
  }, [
    count,
    filter,
    limit,
    colorBy,
    setFilter,
    setLimit,
    setColorBy,
    offerUndo,
  ]);
  return useMemo(
    () => ({ changed: count > 0, count, onReset }),
    [count, onReset],
  );
}
