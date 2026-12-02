import type { Suggestion } from "./geocode";
import type { Selection } from "./use-selection";

/**
 * A place someone set aside to compare: an address they found, or a
 * hexagon. Like what's picked, it's kept in the page's memory only.
 */
export type Pin =
  | { kind: "place"; key: string; place: Suggestion }
  | { kind: "cell"; key: string; h3: string };

/** How many places compare side by side. */
export const PINS_MAX = 3;

/** The pin for what a panel is open for. */
export function pinOf(selection: NonNullable<Selection>): Pin {
  return selection.kind === "place"
    ? {
        kind: "place",
        key: `place:${selection.place.id}`,
        place: selection.place,
      }
    : { kind: "cell", key: `cell:${selection.h3}`, h3: selection.h3 };
}

/**
 * The pins with `pin` put at the end, if it isn't there already and there's
 * room; `full` says there wasn't.
 */
export function addPin(
  pins: readonly Pin[],
  pin: Pin,
): { pins: readonly Pin[]; full: boolean } {
  if (pins.some((kept) => kept.key === pin.key)) return { pins, full: false };
  if (pins.length >= PINS_MAX) return { pins, full: true };
  return { pins: [...pins, pin], full: false };
}

/** The pins with the one keyed `key` swapped for `pin`, which takes its place and its letter. */
export function swapPin(
  pins: readonly Pin[],
  key: string,
  pin: Pin,
): readonly Pin[] {
  return pins.map((kept) => (kept.key === key ? pin : kept));
}

/**
 * The pins without the one keyed `key`. A pin that was waiting for room,
 * picked while there was none, takes the room this makes, at the end.
 */
export function removePin(
  pins: readonly Pin[],
  key: string,
  waiting: Pin | null,
): readonly Pin[] {
  const rest = pins.filter((kept) => kept.key !== key);
  return waiting ? addPin(rest, waiting).pins : rest;
}
