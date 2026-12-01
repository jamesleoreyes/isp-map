import { asOfDate } from "../_lib/describe";
import type { HoveredCell } from "../_lib/use-cell-hover";

const COUNT = new Intl.NumberFormat("en-US");

/** The legend: the filter as a sentence, the ramp, the cell under the pointer, and where the data is from. */
export function Legend({
  title,
  asOf,
  hovered,
}: {
  title: string;
  asOf?: string;
  hovered: HoveredCell | null;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {/* A narrow screen's filter button already says it. */}
      <p className="font-medium text-sm leading-snug max-lg:hidden">{title}</p>
      <div className="flex items-end gap-3">
        <div className="flex flex-col items-center gap-1">
          <span className="h-2.5 w-5 rounded-sm bg-(--map-none)" />
          <span className="text-muted-foreground text-xs">None</span>
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <span className="h-2.5 rounded-sm bg-linear-to-r from-(--map-ramp-1) via-(--map-ramp-3) to-(--map-ramp-5)" />
          <div className="flex justify-between text-muted-foreground text-xs">
            <span>Few</span>
            <span>Half</span>
            <span>All homes</span>
          </div>
        </div>
      </div>
      <p className="min-h-5 text-sm tabular-nums" aria-live="polite">
        {hovered ? (
          `${hovered.share}% of ${COUNT.format(hovered.homes)} homes here (${COUNT.format(hovered.matched)})`
        ) : (
          <>
            <span className="pointer-coarse:hidden">
              Point at a hexagon to see its homes.
            </span>
            <span className="hidden pointer-coarse:inline">
              Tap a hexagon to see its homes.
            </span>
          </>
        )}
      </p>
      <p className="text-muted-foreground text-xs">
        {asOf ? `FCC data as of ${asOfDate(asOf)}` : "FCC data"} · reported by
        providers
      </p>
    </div>
  );
}
