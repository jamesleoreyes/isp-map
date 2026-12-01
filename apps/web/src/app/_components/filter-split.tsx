import type { Filter } from "@isp-map/core";
import type { ReactNode } from "react";
import { shortOfFilter } from "../_lib/describe";

/**
 * A list of providers in two: those that meet the filter, then, under a
 * heading that says why, those that don't, which their rows dim.
 */
export function FilterSplit<T>({
  items,
  filter,
  meets,
  meetsAtAnySpeed,
  children,
}: {
  items: readonly T[];
  filter: Filter;
  meets: (item: T) => boolean;
  /** Whether an item meets the filter at any speed, so speed is all it lacks. */
  meetsAtAnySpeed: (item: T) => boolean;
  /** One item's row: an <li> with its own key. */
  children: (item: T) => ReactNode;
}) {
  const met = items.filter((item) => meets(item));
  const short = items.filter((item) => !meets(item));
  return (
    <>
      {met.length > 0 && (
        <ul className="divide-y">{met.map((item) => children(item))}</ul>
      )}
      {short.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="font-medium text-muted-foreground text-xs">
            {shortOfFilter(filter, short.every(meetsAtAnySpeed))}
          </h3>
          <ul className="divide-y">{short.map((item) => children(item))}</ul>
        </div>
      )}
    </>
  );
}
