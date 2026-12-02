"use client";

import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@isp-map/ui/components/popover";
import { InfoIcon } from "lucide-react";
import type { ReactNode } from "react";

// Comes and goes over 150ms from a touch smaller, from where it's anchored.
const POPUP =
  "w-72 max-w-[calc(100vw-2rem)] text-sm duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-98 data-ending-style:opacity-0";

/**
 * A small ⓘ by a term that explains it in a line or two: on hover after a
 * moment, or on a tap or click, so a phone has it too. A finger gets the
 * site's 44px to hit it. What it says is plain text, nothing to click.
 */
export function InfoTip({
  label,
  children,
}: {
  /** What it explains, for its name: "About Speed". */
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={300}
        aria-label={`About ${label}`}
        className="relative inline-grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground pointer-coarse:after:absolute pointer-coarse:after:size-11"
      >
        <InfoIcon aria-hidden="true" className="size-3.5" />
      </PopoverTrigger>
      <PopoverPopup side="top" className={POPUP}>
        {children}
      </PopoverPopup>
    </Popover>
  );
}
