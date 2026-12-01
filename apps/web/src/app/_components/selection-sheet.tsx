"use client";

import {
  Drawer,
  DrawerBar,
  DrawerContent,
  DrawerPortal,
  DrawerPrimitive,
  DrawerViewport,
} from "@isp-map/ui/components/drawer";
import { type ReactNode, useEffect, useState } from "react";

/** How far up the sheet comes: about half the screen, or nearly all of it. */
export const SNAP_POINTS = [0.45, 0.92];

/**
 * COSS's bottom drawer, as its DrawerPopup draws it, less the backdrop and
 * the keyboard handling: the map stays in reach behind the sheet, and the
 * sheet has no fields to type in.
 */
const SHEET = [
  "pointer-events-auto relative row-start-2 flex max-h-full min-h-0 w-full min-w-0 flex-col rounded-t-2xl border-t bg-popover not-dark:bg-clip-padding pb-[env(safe-area-inset-bottom,0px)] text-popover-foreground shadow-lg/5 outline-none touch-none will-change-transform h-(--drawer-height,auto)",
  "transform-[translateY(calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)))] transition-[transform,box-shadow,height] duration-450 ease-[cubic-bezier(0.32,0.72,0,1)]",
  "data-starting-style:transform-[translateY(calc(100%+env(safe-area-inset-bottom,0px)))] data-ending-style:transform-[translateY(calc(100%+env(safe-area-inset-bottom,0px)))] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-swiping:select-none",
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-t-[calc(var(--radius-2xl)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
  "after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-(--bleed) after:bg-popover has-data-[slot=drawer-bar]:pt-2",
].join(" ");

/**
 * On a narrow screen, what's picked opens in a sheet at the foot of the map.
 * It isn't modal: the map above stays usable, and picking another hexagon
 * there only changes what the sheet holds. Its handle drags it up to see
 * more, or down to close it.
 */
export function SelectionSheet({
  label,
  open,
  onClose,
  children,
}: {
  label: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const [snap, setSnap] = useState<number | string | null>(SNAP_POINTS[0]);
  // Each time it opens, it opens at half height.
  useEffect(() => {
    if (open) setSnap(SNAP_POINTS[0]);
  }, [open]);
  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      modal={false}
      disablePointerDismissal
      snapPoints={SNAP_POINTS}
      snapPoint={snap}
      onSnapPointChange={setSnap}
      snapToSequentialPoints
    >
      <DrawerPortal>
        <DrawerViewport position="bottom" className="pointer-events-none">
          <DrawerPrimitive.Popup aria-label={label} className={SHEET}>
            <DrawerBar />
            <DrawerContent className="flex min-h-0 flex-1 flex-col px-3.5 pt-3 pb-3.5">
              {children}
            </DrawerContent>
          </DrawerPrimitive.Popup>
        </DrawerViewport>
      </DrawerPortal>
    </Drawer>
  );
}
