"use client";

import {
  changedFilterParams,
  DEFAULT_FILTER,
  type Filter,
} from "@isp-map/core";
import { useCallback } from "react";
import type { ColorBy } from "./map-colors";
import { DEFAULT_COLOR_BY } from "./use-color-by";
import { useMaxPrice } from "./use-max-price";

/** How many of the filters differ from how the map opens, and how to put them back. */
export type FilterReset = {
  changed: boolean;
  count: number;
  onReset: () => void;
};

/**
 * The filters back to how the map opens: the filter itself, the price
 * limit, and what the colors stand for. What was searched, what's picked
 * and where the map is all stay as they are.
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
  setColorBy: (next: null) => unknown;
}): FilterReset {
  const [limit, setLimit] = useMaxPrice();
  // Each speed, the connection types, low latency, the providers, the
  // price limit and the coloring count once.
  const count =
    changedFilterParams(filter).length +
    (limit === null ? 0 : 1) +
    (colorBy === DEFAULT_COLOR_BY ? 0 : 1);
  const onReset = useCallback(() => {
    setFilter({ ...DEFAULT_FILTER });
    void setLimit(null);
    void setColorBy(null);
  }, [setFilter, setLimit, setColorBy]);
  return { changed: count > 0, count, onReset };
}
