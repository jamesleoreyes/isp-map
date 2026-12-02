"use client";

import type { Filter } from "@isp-map/core";
import { Toggle } from "@isp-map/ui/components/toggle";
import { applyPreset, isPreset, PRESETS } from "../_lib/presets";

// Chips like the connection types', with the accent's tint on the one the
// filters match right now.
const CHIP =
  "h-7 rounded-full border-input px-2 font-normal text-muted-foreground text-sm transition-[color,background-color,border-color,scale] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.96] data-pressed:border-transparent data-pressed:bg-info/10 data-pressed:text-foreground sm:h-7 dark:data-pressed:bg-info/15";

/**
 * The map's usual questions, each a tap that sets the speed, connections
 * and latency at once, so someone new needn't know what 100/20 means. The
 * one the filters ask for now is marked; changing any of them by hand
 * leaves none marked.
 */
export function FilterPresets({
  filter,
  onChange,
}: {
  filter: Filter;
  onChange: (next: Filter) => void;
}) {
  return (
    <fieldset
      aria-label="Quick picks"
      className="flex min-w-0 flex-wrap gap-1.5"
    >
      {PRESETS.map((preset) => {
        const on = isPreset(filter, preset);
        return (
          <Toggle
            key={preset.id}
            variant="outline"
            pressed={on}
            onPressedChange={() => {
              if (!on) onChange(applyPreset(filter, preset));
            }}
            className={CHIP}
          >
            {preset.label}
          </Toggle>
        );
      })}
    </fieldset>
  );
}
