import type { Suggestion } from "./geocode";

/** How many places picked this visit the search lists. */
export const RECENT_MAX = 5;

/**
 * The places picked this visit, newest first, with `place` put at the top:
 * once each, and no more than RECENT_MAX. They're kept in the page's memory
 * only, as the place picked is, and go when it closes.
 */
export function remember(
  places: readonly Suggestion[],
  place: Suggestion,
): Suggestion[] {
  return [place, ...places.filter((kept) => kept.id !== place.id)].slice(
    0,
    RECENT_MAX,
  );
}
