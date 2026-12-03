import type { Suggestion } from "./geocode";
import type { Selection } from "./use-selection";

/** The letters the places compared go by, in the panel and on the map. */
export const LETTERS = ["A", "B", "C"] as const;

/**
 * A place someone set aside to compare: an address they found, or a
 * hexagon, and the letter it goes by, which it keeps for as long as it's
 * compared. Like what's picked, it's kept in the page's memory only.
 */
export type Pin = (
  | { kind: "place"; key: string; place: Suggestion }
  | { kind: "cell"; key: string; h3: string }
) & { letter: string };

/** How many places compare side by side. */
export const PINS_MAX = LETTERS.length;

/** The pin for what a panel is open for, with no letter until it joins. */
export function pinOf(selection: NonNullable<Selection>): Pin {
  return selection.kind === "place"
    ? {
        kind: "place",
        key: `place:${selection.place.id}`,
        place: selection.place,
        letter: "",
      }
    : {
        kind: "cell",
        key: `cell:${selection.h3}`,
        h3: selection.h3,
        letter: "",
      };
}

/** The first letter none of the pins goes by, or null once they're all taken. */
export function nextLetter(pins: readonly Pin[]): string | null {
  return (
    LETTERS.find((letter) => pins.every((pin) => pin.letter !== letter)) ?? null
  );
}

/** The pins in their letters' order, A first. */
function byLetter(pins: readonly Pin[]): readonly Pin[] {
  return [...pins].sort((a, b) => a.letter.localeCompare(b.letter));
}

/**
 * The pins with `pin` among them, going by the first letter free, if it
 * isn't there already and there's room; `full` says there wasn't.
 */
export function addPin(
  pins: readonly Pin[],
  pin: Pin,
): { pins: readonly Pin[]; full: boolean } {
  if (pins.some((kept) => kept.key === pin.key)) return { pins, full: false };
  const letter = nextLetter(pins);
  if (!letter) return { pins, full: true };
  return { pins: byLetter([...pins, { ...pin, letter }]), full: false };
}

/** The pins with the one keyed `key` swapped for `pin`, which takes its place and its letter. */
export function swapPin(
  pins: readonly Pin[],
  key: string,
  pin: Pin,
): readonly Pin[] {
  return pins.map((kept) =>
    kept.key === key ? { ...pin, letter: kept.letter } : kept,
  );
}

/**
 * The pins without the one keyed `key`, every other keeping its letter. A
 * pin that was waiting for room, picked while there was none, takes the
 * room this makes, and the letter it frees.
 */
export function removePin(
  pins: readonly Pin[],
  key: string,
  waiting: Pin | null,
): readonly Pin[] {
  const rest = pins.filter((kept) => kept.key !== key);
  return waiting ? addPin(rest, waiting).pins : rest;
}
