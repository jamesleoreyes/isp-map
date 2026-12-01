"use client";

import { type ReactNode, useId } from "react";
import { Segmented } from "./segmented";

/**
 * How a panel orders its providers: its own way, named by `first`, or the
 * cheapest first. Something else can take the line's start, such as the
 * key to the bars, and "Sort by" is then said to screen readers only.
 */
export function SortToggle({
  first,
  byPrice,
  onChange,
  lead,
}: {
  first: string;
  byPrice: boolean;
  onChange: (byPrice: boolean) => void;
  lead?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      {lead}
      <span
        id={id}
        className={lead ? "sr-only" : "text-muted-foreground text-xs"}
      >
        Sort by
      </span>
      <Segmented
        labelledBy={id}
        fill={false}
        options={[
          { value: "own", label: first },
          { value: "price", label: "Price" },
        ]}
        value={byPrice ? "price" : "own"}
        onChange={(next) => onChange(next === "price")}
      />
    </div>
  );
}
