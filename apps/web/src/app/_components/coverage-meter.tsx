import { cn } from "@isp-map/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * One part of a bar, as wide as its share of the homes, kept to a sliver at
 * least so the smallest shows. When a filter moves homes between parts,
 * the bar slides to its new split over 300ms rather than jumping.
 */
function Part({ homes, className }: { homes: number; className: string }) {
  if (homes <= 0) return null;
  return (
    <span
      className={cn(
        "min-w-1 basis-0 rounded-full transition-[flex-grow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
        className,
      )}
      style={{ flexGrow: homes }}
    />
  );
}

/**
 * A thin bar out of an area's homes: those a provider reaches that match
 * the filters, those it reaches that don't, in outline any whose speeds an
 * older answer doesn't give, and the rest. The share beside it says the
 * same in words, so screen readers skip it.
 */
export function CoverageMeter({
  match,
  miss,
  open = 0,
  of,
}: {
  match: number;
  miss: number;
  open?: number;
  of: number;
}) {
  return (
    <span aria-hidden="true" className="flex h-1.5 min-w-0 gap-0.5">
      <Part homes={match} className="bg-meter-match" />
      <Part homes={miss} className="bg-meter-miss" />
      <Part homes={open} className="ring-1 ring-meter-miss ring-inset" />
      <Part homes={of - match - miss - open} className="bg-meter-track" />
    </span>
  );
}

function KeyItem({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-3 rounded-full", className)}
      />
      {children}
    </span>
  );
}

/**
 * What the bars' two colors stand for, on one line beside the sort, which
 * leaves it no room for more: the headline's ⓘ says what a bar is.
 */
export function MeterKey() {
  return (
    <p className="flex items-center gap-3 text-muted-foreground text-xs">
      <KeyItem className="bg-meter-match">Matches your filters</KeyItem>
      <KeyItem className="bg-meter-miss">Doesn&apos;t</KeyItem>
    </p>
  );
}
