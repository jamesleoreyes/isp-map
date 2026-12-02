"use client";

import { Button } from "@isp-map/ui/components/button";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectPrimitive,
} from "@isp-map/ui/components/select";
import { cn } from "@isp-map/ui/lib/utils";
import { type LucideIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useRef } from "react";
import { loadSheets } from "../_lib/basemap-scheme";
import { chooseThemeFrom, type ThemeChoice, useTheme } from "../_lib/use-theme";
import { Tip } from "./tip";

const CHOICES: { value: ThemeChoice; label: string; Icon: LucideIcon }[] = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "System", Icon: MonitorIcon },
];

// The icon follows the page's scheme in CSS, so it is right from the first
// paint, and cross-fades when the scheme changes while the page snaps.
const ICON =
  "transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)]";

/**
 * A sun or a moon that opens the choice of light, dark, or the system's
 * scheme, and says so in a tooltip. The scheme chosen spreads out from it.
 * Opening the choice fetches the basemap's colors in each scheme, so the
 * map has them when one is picked.
 */
export function ThemeSwitch() {
  const { choice } = useTheme();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Select<ThemeChoice>
      value={choice}
      onOpenChange={(open) => {
        if (open) loadSheets();
      }}
      onValueChange={(next) => {
        if (next) chooseThemeFrom(next, trigger.current);
      }}
    >
      <Tip label="Light or dark mode" side="bottom">
        <SelectPrimitive.Trigger
          ref={trigger}
          aria-label="Light or dark mode"
          render={<Button variant="outline" size="icon-lg" />}
        >
          <span className="relative">
            <SunIcon
              aria-hidden="true"
              data-keeps-transitions=""
              className={cn(
                ICON,
                "dark:scale-25 dark:opacity-0 dark:blur-[4px]",
              )}
            />
            <MoonIcon
              aria-hidden="true"
              data-keeps-transitions=""
              className={cn(
                ICON,
                "absolute inset-0 scale-25 opacity-0 blur-[4px] dark:scale-100 dark:opacity-100 dark:blur-none",
              )}
            />
          </span>
        </SelectPrimitive.Trigger>
      </Tip>
      <SelectPopup alignItemWithTrigger={false} align="end">
        {CHOICES.map(({ value, label, Icon }) => (
          <SelectItem key={value} value={value}>
            <span className="flex items-center gap-2">
              <Icon aria-hidden="true" />
              {label}
            </span>
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
