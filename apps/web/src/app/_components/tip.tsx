"use client";

import { Kbd, KbdGroup } from "@isp-map/ui/components/kbd";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@isp-map/ui/components/tooltip";
import type { ComponentProps, ReactElement } from "react";

// In over 125ms from a touch smaller, with the site's ease-out, and out the
// same way. Once one is open, the next opens at once and without the fade
// (COSS's data-instant), so a row of them keeps up with the pointer.
const TIP = "duration-125 ease-[cubic-bezier(0.23,1,0.32,1)]";

/**
 * Names an icon-only control on hover and keyboard focus, after the wait
 * the page's TooltipProvider sets, with any key that does the same. The
 * control keeps its own aria-label, since a tooltip never shows on a touch
 * screen.
 */
export function Tip({
  label,
  side = "top",
  keys,
  children,
}: {
  label: string;
  side?: ComponentProps<typeof TooltipPopup>["side"];
  /** Keys that do what the control does, shown after its name. */
  keys?: readonly string[];
  /** The control, which the tooltip's trigger renders as. */
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipPopup side={side} sideOffset={8} className={TIP}>
        <span className="flex items-center gap-2">
          {label}
          {keys && (
            <KbdGroup>
              {keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </KbdGroup>
          )}
        </span>
      </TooltipPopup>
    </Tooltip>
  );
}
