"use client";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import { cn } from "@isp-map/ui/lib/utils";

/** One option of a segmented control. */
export type Segment<T extends string = string> = { value: T; label: string };

// A track with the chosen option raised out of it: light enough that a row
// of them never outweighs what they filter. The track's corners are an
// option's radius plus its padding, so the two curves run parallel.
const TRACK = "rounded-lg bg-muted p-0.5";
const OPTION =
  "rounded-md px-2.5 text-muted-foreground text-sm transition-[color,background-color,box-shadow] duration-150 ease-out hover:bg-transparent hover:text-foreground data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-(--shadow-raised) dark:data-pressed:bg-input";
// Filling its row, the options share the width evenly; otherwise each is as
// wide as its name, which a shared width would cut short.
const SHARED = "flex-1 px-2";

/** A choice of one among a few, as a segmented control. */
export function Segmented<T extends string>({
  labelledBy,
  options,
  value,
  onChange,
  fill = true,
}: {
  /** The ids of what names the control. */
  labelledBy: string;
  options: readonly Segment<T>[];
  value: T;
  onChange: (next: T) => void;
  /** Whether it fills its row, its options sharing the width. */
  fill?: boolean;
}) {
  return (
    <ToggleGroup
      aria-labelledby={labelledBy}
      size="sm"
      value={[value]}
      onValueChange={(next) => {
        if (next[0]) onChange(next[0] as T);
      }}
      className={cn(TRACK, fill && "w-full")}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className={cn(OPTION, fill && SHARED)}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
