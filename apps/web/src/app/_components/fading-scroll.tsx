"use client";

import { ScrollArea } from "@isp-map/ui/components/scroll-area";
import { cn } from "@isp-map/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * A card's part that scrolls, in COSS's ScrollArea: its edges fade where
 * there's more to scroll to, its scrollbar shows only while it's used, and
 * a scroll that reaches its end goes no further, to the map or the page.
 * In a sheet, which takes touches to drag, it takes them to scroll.
 * It reaches out through the card's padding to its edges, so the scrollbar
 * sits there, clear of what scrolls, which brings its own padding back.
 * It's a flex column all the way down, so in a card that's only as tall as
 * what it holds, it shrinks to the room the card leaves it.
 */
export function FadingScroll({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("-mx-3.5 flex min-h-0 flex-col", className)}>
      <ScrollArea
        scrollFade
        overscrollContain
        className="flex touch-auto flex-col *:data-[slot=scroll-area-viewport]:h-auto *:data-[slot=scroll-area-viewport]:min-h-0"
      >
        {children}
      </ScrollArea>
    </div>
  );
}
