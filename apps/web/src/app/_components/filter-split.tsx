import type { Filter } from "@isp-map/core";
import type { ReactNode } from "react";
import { shortOfFilter } from "../_lib/describe";
import type { Miss } from "../_lib/prices";

/** Lowest first, with the items that have no rank last. */
function byRank<T>(items: T[], rank: (item: T) => number | null): T[] {
  return [...items].sort((a, b) => {
    const x = rank(a);
    const y = rank(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return x - y;
  });
}

/**
 * A list of providers in two: those that meet the filter and the price
 * limit, then, under a heading that says why, those that don't, which
 * their rows dim. Each part keeps the list's order, or a rank's if given.
 */
export function FilterSplit<T>({
  items,
  filter,
  limit,
  missOf,
  rank,
  children,
}: {
  items: readonly T[];
  filter: Filter;
  /** The price limit, if one is set. */
  limit: number | null;
  /** Why an item misses, or null if it meets. */
  missOf: (item: T) => Miss | null;
  /** What to order each part by, lowest first, such as a price. */
  rank?: (item: T) => number | null;
  /** One item's row: an <li> with its own key. */
  children: (item: T, meets: boolean) => ReactNode;
}) {
  const misses = items.map((item) => missOf(item));
  const order = (part: T[]) => (rank ? byRank(part, rank) : part);
  const met = order(items.filter((_, i) => misses[i] === null));
  const short = order(items.filter((_, i) => misses[i] !== null));
  const why = new Set(misses.filter((miss) => miss !== null));
  return (
    <>
      {met.length > 0 && (
        <ul className="divide-y">{met.map((item) => children(item, true))}</ul>
      )}
      {short.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="font-medium text-muted-foreground text-xs">
            {shortOfFilter(filter, why, limit)}
          </h3>
          <ul className="divide-y">
            {short.map((item) => children(item, false))}
          </ul>
        </div>
      )}
    </>
  );
}
