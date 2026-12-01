"use client";

import { Badge } from "@isp-map/ui/components/badge";
import { cn } from "@isp-map/ui/lib/utils";
import { useRef, useState } from "react";
import type { FilterReset } from "../_lib/use-reset-filters";
import { PRESENCE, ResetFilters } from "./reset-filters";

/**
 * The filters' heading on a wide screen. Once anything differs from how the
 * map opens, it says how many, and Reset comes in beside it. Reset hands
 * the focus to the heading as it leaves, so a keyboard keeps its place.
 */
export function FiltersHeading({ changed, count, onReset }: FilterReset) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The count it last had, so it doesn't read 0 as it fades away.
  const [shown, setShown] = useState(count);
  if (count > 0 && count !== shown) setShown(count);
  return (
    <div className="flex h-6 items-center justify-between gap-3">
      <h2
        ref={heading}
        tabIndex={-1}
        className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs outline-none"
      >
        Filters
        <Badge
          variant="info"
          data-shown={changed}
          className={cn(PRESENCE, "rounded-full tabular-nums")}
        >
          {shown}
          <span className="sr-only"> changed</span>
        </Badge>
      </h2>
      <ResetFilters
        changed={changed}
        onReset={() => {
          onReset();
          heading.current?.focus();
        }}
        variant="outline"
        hideWhenUnchanged
      />
    </div>
  );
}
