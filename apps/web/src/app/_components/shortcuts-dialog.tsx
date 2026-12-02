"use client";

import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@isp-map/ui/components/dialog";
import { Kbd } from "@isp-map/ui/components/kbd";
import { SHORTCUTS } from "../_lib/use-page-keys";

/**
 * The page's keyboard shortcuts, each with its key. It's opened by a key
 * as often as a click, so it opens at once, without the dialog's motion.
 */
export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-sm transition-none">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <DialogPanel>
          <dl className="flex flex-col gap-2.5 text-sm">
            {SHORTCUTS.map(({ keys, does }) => (
              <div
                key={does}
                className="flex items-center justify-between gap-4"
              >
                <dt className="text-muted-foreground">{does}</dt>
                <dd className="flex gap-1">
                  {keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
