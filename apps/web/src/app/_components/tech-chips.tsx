"use client";

import {
  TECH_CHOICE_LABELS,
  TECH_CHOICES,
  type TechChoice,
} from "@isp-map/core";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import { cn } from "@isp-map/ui/lib/utils";
import { CheckIcon, PlusIcon } from "lucide-react";

// A counted technology is tinted with the accent and checked; one left
// out is outlined, with a plus to add it. Many may be chosen, so these are
// chips rather than a segmented control's one choice.
const CHIP =
  "h-7 gap-1.5 rounded-full border-input ps-2 pe-2.5 font-normal text-muted-foreground text-sm transition-[color,background-color,border-color,scale] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.96] data-pressed:border-transparent data-pressed:bg-info/10 data-pressed:text-foreground data-pressed:hover:bg-info/15 sm:h-7 dark:data-pressed:bg-info/15 dark:data-pressed:hover:bg-info/20";

// The plus and the check share a place and cross-fade, so a chip keeps its
// width as it turns on or off.
const ICON =
  "size-3.5 transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)]";

/** The technologies a home's service may come over. At least one stays chosen. */
export function TechChips({
  labelledBy,
  value,
  onChange,
}: {
  labelledBy: string;
  value: TechChoice[];
  onChange: (tech: TechChoice[]) => void;
}) {
  return (
    <ToggleGroup
      aria-labelledby={labelledBy}
      multiple
      value={value}
      onValueChange={(next) => {
        if (next.length > 0) onChange(next as TechChoice[]);
      }}
      className="w-full flex-wrap gap-1.5"
    >
      {TECH_CHOICES.map((choice) => (
        <ToggleGroupItem key={choice} value={choice} className={CHIP}>
          <span className="relative flex">
            <PlusIcon
              aria-hidden="true"
              className={cn(
                ICON,
                "in-data-pressed:scale-25 in-data-pressed:opacity-0 in-data-pressed:blur-[4px]",
              )}
            />
            <CheckIcon
              aria-hidden="true"
              className={cn(
                ICON,
                "absolute inset-0 scale-25 text-info opacity-0 blur-[4px] in-data-pressed:scale-100 in-data-pressed:opacity-100 in-data-pressed:blur-none",
              )}
            />
          </span>
          {TECH_CHOICE_LABELS[choice]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
