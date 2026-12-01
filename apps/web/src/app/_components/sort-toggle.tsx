"use client";

import { useId } from "react";
import { Segmented } from "./segmented";

/** How a panel orders its providers: its own way, named by `first`, or the cheapest first. */
export function SortToggle({
  first,
  byPrice,
  onChange,
}: {
  first: string;
  byPrice: boolean;
  onChange: (byPrice: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <span id={id} className="text-muted-foreground text-xs">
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
