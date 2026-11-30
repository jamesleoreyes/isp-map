"use client";

import {
  changedFilterParams,
  type Filter,
  filterFromParams,
} from "@isp-map/core";
import { parseAsString, useQueryStates } from "nuqs";
import { useCallback, useMemo } from "react";

const KEYS = {
  tech: parseAsString,
  down: parseAsString,
  up: parseAsString,
  ll: parseAsString,
  isp: parseAsString,
};

type Key = keyof typeof KEYS;

/**
 * The filter, kept in the page's address so a view can be shared. Only what
 * differs from the default is written, in core's codec. Never an address
 * someone searched for.
 */
export function useFilter(): [Filter, (next: Filter) => void] {
  const [params, setParams] = useQueryStates(KEYS, { history: "replace" });
  const filter = useMemo(
    () => filterFromParams((key) => params[key as Key]),
    [params],
  );
  const setFilter = useCallback(
    (next: Filter) => {
      const changed = new Map(changedFilterParams(next));
      const values = Object.fromEntries(
        (Object.keys(KEYS) as Key[]).map((key) => [
          key,
          changed.get(key) || null,
        ]),
      ) as Record<Key, string | null>;
      void setParams(values);
    },
    [setParams],
  );
  return [filter, setFilter];
}
