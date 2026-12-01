"use client";

/*
 * Placeholders shaped like what's on its way: a panel's providers, its
 * headline and the line over its list. They pulse gently, and hold the
 * space their content will take, so it arrives without a jolt.
 */

import { ChevronDownIcon } from "lucide-react";
import { useSatelliteOpen } from "../_lib/use-remembered-open";

const BAR = "rounded-full bg-foreground/8";
const ROWS = ["first", "second", "third", "fourth"];

/** A provider's row: its logo, name and price, then a line of what it offers. */
function SkeletonRow() {
  return (
    <li className="flex flex-col gap-1 py-2.5">
      <div className="flex items-center gap-2 py-1">
        <span className="size-5 shrink-0 rounded-[5px] bg-foreground/8" />
        <span className={`h-3 w-28 ${BAR}`} />
        <span className={`ms-auto h-3 w-14 ${BAR}`} />
      </div>
      <div className="flex h-4 items-center gap-2 ps-7">
        <span className={`h-2.5 w-16 ${BAR}`} />
        <span className={`h-2.5 w-20 ${BAR}`} />
        <span className={`ms-auto h-2.5 w-24 ${BAR}`} />
      </div>
    </li>
  );
}

/** Rows standing in for a list of providers while it loads. */
export function ProviderSkeleton({
  rows = 3,
  label,
}: {
  rows?: number;
  label: string;
}) {
  return (
    <div role="status" aria-label={label} className="motion-safe:animate-pulse">
      <ul className="divide-y" aria-hidden="true">
        {ROWS.slice(0, rows).map((row) => (
          <SkeletonRow key={row} />
        ))}
      </ul>
    </div>
  );
}

/**
 * A panel's body while it loads, laid out as it will be: its headline, the
 * line over its list, the list, and the satellite offers under their own
 * heading, open or closed as they were left.
 */
export function PanelSkeleton({ label }: { label: string }) {
  const [satelliteOpen] = useSatelliteOpen();
  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="flex h-8 items-center gap-2">
          <span className={`h-6 w-14 ${BAR}`} />
          <span className={`h-3 w-48 ${BAR}`} />
        </div>
        <div className="mt-3 flex h-8 items-center justify-between">
          <span className={`h-2.5 w-40 ${BAR}`} />
          <span className="h-8 w-32 rounded-lg bg-foreground/6" />
        </div>
      </div>
      <ProviderSkeleton rows={4} label={label} />
      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-2 py-1 font-medium text-sm">
          Satellite
          <ChevronDownIcon
            className={
              satelliteOpen
                ? "size-4 rotate-180 text-muted-foreground"
                : "size-4 text-muted-foreground"
            }
          />
        </div>
        {satelliteOpen && (
          <div className="motion-safe:animate-pulse">
            <ul className="divide-y">
              {ROWS.slice(0, 3).map((row) => (
                <SkeletonRow key={row} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
