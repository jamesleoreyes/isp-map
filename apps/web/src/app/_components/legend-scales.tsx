import { DOWN_THRESHOLDS, tierLabel } from "@isp-map/core";
import { type PointerEvent, useEffect, useState } from "react";
import { type Focus, NO_SHARE, SHARE_BANDS, shareBand } from "../_lib/focus";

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

// A swatch for what's under the pointer rises a little and names itself in
// full ink, over 150ms, so the eye goes from the map to its color here.
const LIFT =
  "transition-[translate,color] duration-150 ease-out motion-safe:group-data-[active=true]:-translate-y-0.5";

/** What the legend tells the map to pick out as the pointer moves over it. */
type OnFocus = (focus: Focus | null) => void;

/**
 * Lets go of what a scale picked out on the map once the scale goes, as it
 * does when nothing in view matches: a pointer leaving never says so then,
 * and the map would stay washed out with no scale to explain it.
 */
function useLetGoWhenGone(onFocus: OnFocus | undefined) {
  useEffect(() => () => onFocus?.(null), [onFocus]);
}

/**
 * Hover handlers that pick out `focus` on the map while a mouse is over
 * a part of the scale. A touch has no hover, so it leaves the map alone.
 */
function picks(
  onFocus: OnFocus | undefined,
  focus: (event: PointerEvent) => Focus,
) {
  if (!onFocus) return {};
  return {
    onPointerMove: (event: PointerEvent) => {
      if (event.pointerType === "mouse") onFocus(focus(event));
    },
    onPointerLeave: () => onFocus(null),
  };
}

function Swatch({
  color,
  label,
  active = false,
  onFocus,
  focus,
}: {
  color: string;
  label: string;
  active?: boolean;
  onFocus?: OnFocus;
  /** What the map picks out while the pointer is on it. */
  focus?: Focus;
}) {
  return (
    <div
      data-active={active}
      className="group flex flex-col items-center gap-1"
      {...(focus ? picks(onFocus, () => focus) : {})}
    >
      <span className={`h-2.5 w-5 rounded-sm ${color} ${LIFT}`} />
      <span
        className={`whitespace-nowrap text-muted-foreground text-xs group-data-[active=true]:text-foreground ${LIFT}`}
      >
        {label}
      </span>
    </div>
  );
}

/**
 * The tick that stands on the ramp where the hexagon under the pointer
 * sits. It slides from one hexagon's place to the next, over 150ms, but
 * starts at its place each time the pointer comes back to the map, and
 * fades as it leaves.
 */
function RampMarker({ share }: { share: number | null }) {
  const [mark, setMark] = useState({ at: 0, shown: false, slide: false });
  if (share === null && mark.shown) {
    setMark({ ...mark, shown: false, slide: false });
  } else if (share !== null && (share !== mark.at || !mark.shown)) {
    setMark({ at: share, shown: true, slide: mark.shown });
  }
  return (
    <span
      aria-hidden="true"
      data-shown={mark.shown}
      data-slide={mark.slide}
      className="pointer-events-none absolute inset-0 transition-opacity duration-150 ease-out data-[shown=false]:opacity-0 motion-safe:data-[slide=true]:transition-[opacity,translate]"
      style={{ translate: `${mark.at}% 0` }}
    >
      <span className="absolute top-1/2 left-0 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-2 ring-background" />
    </span>
  );
}

/** The fifth of the ramp the pointer is on, ringed, for the hexagons the map picks out. */
function BandRing({ focus }: { focus: Focus | null }) {
  const band = focus?.by === "share" && focus.to > 0 ? focus : null;
  const width = 100 / SHARE_BANDS;
  return (
    <span
      aria-hidden="true"
      data-shown={band !== null}
      className="pointer-events-none absolute -inset-y-1 rounded-md ring-2 ring-foreground/55 transition-[left,opacity] duration-150 ease-out data-[shown=false]:opacity-0"
      style={{
        width: `${width}%`,
        left: band ? `${band.to - width}%` : undefined,
      }}
    />
  );
}

/**
 * The share ramp: none, then a few homes to all of them, marked where the
 * hexagon under the pointer is. Pointing at the ramp picks out the
 * hexagons in its fifth under the pointer, and at None those without a
 * home that matches.
 */
export function ShareScale({
  share,
  focus,
  onFocus,
}: {
  share: number | null;
  focus: Focus | null;
  onFocus?: OnFocus;
}) {
  useLetGoWhenGone(onFocus);
  const along = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return shareBand((event.clientX - box.left) / box.width);
  };
  return (
    <div className="flex items-end gap-3">
      <Swatch
        color="bg-(--map-none)"
        label="None"
        active={share === 0 || (focus?.by === "share" && focus.to === 0)}
        onFocus={onFocus}
        focus={NO_SHARE}
      />
      <div className="flex flex-1 flex-col gap-1">
        <span
          className="relative h-2.5 rounded-sm bg-linear-to-r from-(--map-ramp-1) via-(--map-ramp-3) to-(--map-ramp-5)"
          {...picks(onFocus, along)}
        >
          <BandRing focus={focus} />
          <RampMarker share={share ? share : null} />
        </span>
        <div className="flex justify-between text-muted-foreground text-xs">
          <span>Few</span>
          <span>Half</span>
          <span>All homes</span>
        </div>
      </div>
    </div>
  );
}

/**
 * The speed steps: grey under the filter's download, then each tier from
 * it up, with the step of the hexagon under the pointer raised. Pointing
 * at a step picks out the hexagons whose best is that step.
 */
export function SpeedScale({
  minDown,
  best,
  focus,
  onFocus,
}: {
  minDown: number;
  /** The best tier of the hexagon under the pointer, or null. */
  best: number | null;
  focus: Focus | null;
  onFocus?: OnFocus;
}) {
  useLetGoWhenGone(onFocus);
  const from = Math.max(1, minDown);
  const under = from > 1 ? `Under ${tierLabel(DOWN_THRESHOLDS, from)}` : "None";
  const picked = (tier: number) =>
    best === tier || (focus?.by === "tier" && focus.tier === tier);
  return (
    <div className="flex items-end gap-3">
      <Swatch
        color="bg-(--map-none)"
        label={under}
        active={(best !== null && best < from) || focus?.by === "under"}
        onFocus={onFocus}
        focus={{ by: "under", tier: from }}
      />
      <div className="flex flex-1 gap-0.5">
        {TIERS.filter((tier) => tier >= from).map((tier) => (
          <div
            key={tier}
            data-active={picked(tier)}
            className="group flex flex-1 flex-col items-center gap-1"
            {...picks(onFocus, () => ({ by: "tier", tier }))}
          >
            <span
              className={`h-2.5 w-full rounded-sm ${TIER_COLOR[tier - 1]} ${LIFT}`}
            />
            <span
              className={`whitespace-nowrap text-muted-foreground text-xs group-data-[active=true]:text-foreground ${LIFT}`}
            >
              {tier === 1 ? "<25" : tierLabel(DOWN_THRESHOLDS, tier)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
