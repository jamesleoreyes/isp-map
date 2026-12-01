"use client";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import { useId } from "react";

// As the filter bar's toggles: small text, and a chosen one filled.
const ITEM =
  "text-sm data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary/90 dark:data-pressed:bg-primary dark:data-pressed:hover:bg-primary/90";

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
      <span id={id} className="font-medium text-muted-foreground text-xs">
        Sort by
      </span>
      <ToggleGroup
        aria-labelledby={id}
        size="sm"
        variant="outline"
        value={[byPrice ? "price" : "own"]}
        onValueChange={(next) => next[0] && onChange(next[0] === "price")}
      >
        <ToggleGroupItem value="own" className={ITEM}>
          {first}
        </ToggleGroupItem>
        <ToggleGroupItem value="price" className={ITEM}>
          Price
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
