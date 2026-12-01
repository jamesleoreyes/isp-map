"use client";

import { Button } from "@isp-map/ui/components/button";
import { cn } from "@isp-map/ui/lib/utils";
import { RotateCcwIcon } from "lucide-react";
import type { FilterReset } from "../_lib/use-reset-filters";

/**
 * Comes and goes on data-shown: in over 200ms, from a touch smaller, never
 * from nothing, and out faster, over 150ms. Hidden, it's out of the tab
 * order and of what a screen reader reads. With reduced motion it fades
 * without the scale.
 */
export const PRESENCE =
  "transition-[opacity,scale,visibility] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-[shown=false]:invisible data-[shown=false]:opacity-0 data-[shown=false]:duration-150 motion-safe:data-[shown=false]:scale-96";

// It gives under a press in 150ms, and comes back as it came in.
const PRESS = "active:scale-[0.96] active:duration-150";

// Always there, dimmed while there's nothing to put back. Unlike a disabled
// button, a pressed one never drops the focus.
const DIM = "aria-disabled:pointer-events-none aria-disabled:opacity-64";

/**
 * Puts the filters back to how the map opens. Where space allows it waits,
 * dimmed, until there's something to reset; where it must catch the eye,
 * it's hidden until then, and comes in as the filters change.
 */
export function ResetFilters({
  changed,
  onReset,
  variant = "ghost",
  size = "xs",
  hideWhenUnchanged = false,
  className,
}: Pick<FilterReset, "changed" | "onReset"> & {
  variant?: "ghost" | "outline";
  size?: "xs" | "default";
  hideWhenUnchanged?: boolean;
  className?: string;
}) {
  return (
    <Button
      variant={variant}
      size={size}
      aria-label="Reset filters"
      aria-disabled={(!hideWhenUnchanged && !changed) || undefined}
      data-shown={hideWhenUnchanged ? changed : undefined}
      onClick={changed ? onReset : undefined}
      className={cn(PRESENCE, PRESS, !hideWhenUnchanged && DIM, className)}
    >
      <RotateCcwIcon aria-hidden="true" />
      Reset
    </Button>
  );
}
