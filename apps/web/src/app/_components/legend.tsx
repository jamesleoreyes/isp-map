import { DOWN_THRESHOLDS, tierLabel } from "@isp-map/core";
import { Button } from "@isp-map/ui/components/button";
import { FunnelXIcon } from "lucide-react";
import { asOfDate } from "../_lib/describe";
import type { Coloring } from "../_lib/map-colors";
import { tierWord } from "../_lib/offers";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useMaxPrice } from "../_lib/use-max-price";
import { AboutLink } from "./map-links";

const COUNT = new Intl.NumberFormat("en-US");
const TIERS = [1, 2, 3, 4, 5, 6];
// One plain class for each tier, so Tailwind finds every one.
const TIER_COLOR = [
  "bg-(--map-tier-1)",
  "bg-(--map-tier-2)",
  "bg-(--map-tier-3)",
  "bg-(--map-tier-4)",
  "bg-(--map-tier-5)",
  "bg-(--map-tier-6)",
];

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`h-2.5 w-5 rounded-sm ${color}`} />
      <span className="whitespace-nowrap text-muted-foreground text-xs">
        {label}
      </span>
    </div>
  );
}

/** The share ramp: none, then a few homes to all of them. */
function ShareScale() {
  return (
    <div className="flex items-end gap-3">
      <Swatch color="bg-(--map-none)" label="None" />
      <div className="flex flex-1 flex-col gap-1">
        <span className="h-2.5 rounded-sm bg-linear-to-r from-(--map-ramp-1) via-(--map-ramp-3) to-(--map-ramp-5)" />
        <div className="flex justify-between text-muted-foreground text-xs">
          <span>Few</span>
          <span>Half</span>
          <span>All homes</span>
        </div>
      </div>
    </div>
  );
}

/** The speed steps: grey under the filter's download, then each tier from it up. */
function SpeedScale({ minDown }: { minDown: number }) {
  const from = Math.max(1, minDown);
  const under = from > 1 ? `Under ${tierLabel(DOWN_THRESHOLDS, from)}` : "None";
  return (
    <div className="flex items-end gap-3">
      <Swatch color="bg-(--map-none)" label={under} />
      <div className="flex flex-1 gap-0.5">
        {TIERS.filter((tier) => tier >= from).map((tier) => (
          <div key={tier} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={`h-2.5 w-full rounded-sm ${TIER_COLOR[tier - 1]}`}
            />
            <span className="whitespace-nowrap text-muted-foreground text-xs">
              {tier === 1 ? "<25" : tierLabel(DOWN_THRESHOLDS, tier)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** What the legend says of the cell under the pointer, in the map's own terms. */
function hoveredText(cell: HoveredCell, coloring: Coloring): string {
  const homes = `${COUNT.format(cell.homes)} homes`;
  if (coloring.by === "share") {
    return `${cell.share}% of ${homes} here (${COUNT.format(cell.matched)})`;
  }
  const from = Math.max(1, coloring.minDown);
  if (cell.best === 0) return `None of this service here · ${homes}`;
  if (cell.best < from) {
    return `Under ${tierLabel(DOWN_THRESHOLDS, from)} here · ${homes}`;
  }
  if (cell.best === 1) return `Under 25 Mbps here · ${homes}`;
  const unit = cell.best >= 5 ? "" : " Mbps";
  return `Up to ${tierWord(DOWN_THRESHOLDS, cell.best)}${unit} here · ${homes}`;
}

/** The cell under the pointer, or what a click shows: a hexagon's homes, or at street zoom, a house's providers. */
function HoverLine({
  hovered,
  coloring,
  streetZoom,
}: {
  hovered: HoveredCell | null;
  coloring: Coloring;
  streetZoom: boolean;
}) {
  return (
    <p className="min-h-5 text-sm tabular-nums" aria-live="polite">
      {hovered ? (
        hoveredText(hovered, coloring)
      ) : streetZoom ? (
        <>
          <span className="pointer-coarse:hidden">
            Point at a house number to see what it can get.
          </span>
          <span className="hidden pointer-coarse:inline">
            Tap a house number to see what it can get.
          </span>
        </>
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
  );
}

/**
 * Said in place of the scale when not one home in view matches: why the
 * map is all grey, and the way back to a map that isn't.
 */
function NoMatches({ onReset }: { onReset: () => void }) {
  return (
    <div role="status" className="flex gap-2.5 rounded-lg bg-muted p-3">
      <FunnelXIcon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <p className="font-medium text-sm">No homes in view match</p>
          <p className="text-muted-foreground text-xs">
            Zoom out, or try a slower speed, more connection types or other
            providers.
          </p>
        </div>
        <Button size="xs" variant="outline" onClick={onReset}>
          Reset filters
        </Button>
      </div>
    </div>
  );
}

/** The legend: the filter as a sentence, the scale, the cell under the pointer, and where the data is from. */
export function Legend({
  title,
  coloring,
  asOf,
  hovered,
  noMatches = false,
  onReset,
  streetZoom = false,
}: {
  title: string;
  coloring: Coloring;
  asOf?: string;
  hovered: HoveredCell | null;
  /** Whether not one home in view matches, so the map is all grey. */
  noMatches?: boolean;
  /** Puts the filter back as the site first shows it. */
  onReset?: () => void;
  /** Whether the map is close enough to show house numbers, which a click picks. */
  streetZoom?: boolean;
}) {
  const [limit] = useMaxPrice();
  return (
    <div className="flex flex-col gap-2.5">
      {/* A narrow screen's filter button already says it. */}
      <p className="font-medium text-sm leading-snug max-lg:hidden">{title}</p>
      {noMatches && onReset ? (
        <NoMatches onReset={onReset} />
      ) : (
        <>
          {coloring.by === "best" ? (
            <SpeedScale minDown={coloring.minDown} />
          ) : (
            <ShareScale />
          )}
          <HoverLine
            hovered={hovered}
            coloring={coloring}
            streetZoom={streetZoom}
          />
        </>
      )}
      {limit !== null && (
        <p className="text-muted-foreground text-xs">
          The ${limit}/mo limit sorts the providers in the panels. The
          map&apos;s colors don&apos;t follow it, since a price isn&apos;t tied
          to a place.
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        {asOf ? `FCC data as of ${asOfDate(asOf)}` : "FCC data"} · reported by
        providers · <AboutLink />
      </p>
    </div>
  );
}
