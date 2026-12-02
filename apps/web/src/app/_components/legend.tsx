import { DOWN_THRESHOLDS, tierLabel } from "@isp-map/core";
import { Button } from "@isp-map/ui/components/button";
import { FunnelXIcon } from "lucide-react";
import { asOfDate } from "../_lib/describe";
import type { Focus } from "../_lib/focus";
import type { InView } from "../_lib/in-view";
import type { Coloring } from "../_lib/map-colors";
import { shortPercent, tierWord } from "../_lib/offers";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useMaxPrice } from "../_lib/use-max-price";
import { ShareScale, SpeedScale } from "./legend-scales";
import { AboutLink } from "./map-links";

const COUNT = new Intl.NumberFormat("en-US");
const COMPACT = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * How the view does as a whole: the share of its homes that can get the
 * filter, out of how many, read from the hexagons drawn in it each time the
 * map settles.
 */
function ViewHeadline({ inView, phrase }: { inView: InView; phrase: string }) {
  if (inView.homes === 0) return null;
  return (
    <p className="text-sm tabular-nums leading-snug">
      <span className="font-semibold">
        {shortPercent(inView.matched, inView.homes)}
      </span>{" "}
      <span className="text-muted-foreground">
        of the {COMPACT.format(inView.homes)} homes in view {phrase}
      </span>
    </p>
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
function NoMatches({ onReset }: { onReset?: () => void }) {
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
        {onReset && (
          <Button size="xs" variant="outline" onClick={onReset}>
            Reset filters
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * The legend: the filter as a sentence, how the view does as a whole, the
 * scale, the cell under the pointer, and where the data is from. Pointing
 * at the scale picks out its hexagons on the map.
 */
export function Legend({
  title,
  phrase,
  coloring,
  asOf,
  hovered,
  inView,
  focus,
  onFocus,
  onShortcuts,
  onReset,
  streetZoom = false,
}: {
  title: string;
  /** What a home in view can get, after "of the homes in view": "can get 100/20+". */
  phrase: string;
  coloring: Coloring;
  asOf?: string;
  hovered: HoveredCell | null;
  /** What's in view: when not one home there matches, the map is all grey. */
  inView: InView;
  /** The part of the scale the map picks out, and how to change it. */
  focus: Focus | null;
  onFocus?: (focus: Focus | null) => void;
  /** Opens the list of keyboard shortcuts, which a mouse and keyboard can use. */
  onShortcuts?: () => void;
  /** Puts the filter back as the site first shows it, while there's something to put back. */
  onReset?: () => void;
  /** Whether the map is close enough to show house numbers, which a click picks. */
  streetZoom?: boolean;
}) {
  const [limit] = useMaxPrice();
  return (
    <div className="flex flex-col gap-2.5">
      {/* A narrow screen's filter button already says it. */}
      <p className="font-medium text-sm leading-snug max-lg:hidden">{title}</p>
      {inView.matches === "none" ? (
        <NoMatches onReset={onReset} />
      ) : (
        <>
          <ViewHeadline inView={inView} phrase={phrase} />
          {coloring.by === "best" ? (
            <SpeedScale
              minDown={coloring.minDown}
              best={hovered?.best ?? null}
              focus={focus}
              onFocus={onFocus}
            />
          ) : (
            <ShareScale
              share={hovered?.share ?? null}
              focus={focus}
              onFocus={onFocus}
            />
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
        {onShortcuts && (
          <span className="hidden pointer-fine:inline">
            {" · "}
            <button
              type="button"
              onClick={onShortcuts}
              className="underline underline-offset-2 hover:text-foreground"
            >
              Shortcuts
            </button>
          </span>
        )}
      </p>
    </div>
  );
}
