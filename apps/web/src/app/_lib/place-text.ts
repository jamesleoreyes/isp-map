import { STATES } from "@isp-map/core";

/**
 * The rest of a place's name, with its state as the state's postal code
 * when there's more to it than the state: "Raleigh, NC 27601", but
 * "North Carolina" alone. The state is the last of its name in the line,
 * so a city named for it keeps its own name.
 */
export function shortDetail(detail: string, state: string | null): string {
  const name = STATES.find((s) => s.usps === state)?.name;
  if (!state || !name || detail === name) return detail;
  const at = detail.lastIndexOf(name);
  if (at < 0) return detail;
  return detail.slice(0, at) + state + detail.slice(at + name.length);
}

/** A run of a name: its text, where it starts, and whether it's what was typed. */
export type Part = { text: string; at: number; typed: boolean };

// A word of a name that shortens the word typed, as Mapbox can write
// "East" or "Street": "E" for "east", "St" for "street". Letters only, so a
// house number never stands for a longer one.
const shortens = (word: string, typed: string) =>
  /^\p{L}+$/u.test(word) && typed.startsWith(word);

/**
 * How much of each of a name's words was typed, in order: its first
 * letters, or all of it where it shortens the word typed, unless a later
 * word starts with that word in full.
 */
function typedLengths(words: readonly string[], typed: readonly string[]) {
  const lengths = words.map(() => 0);
  let next = 0;
  words.forEach((word, i) => {
    const wanted = typed[next];
    if (!wanted) return;
    if (word.startsWith(wanted)) {
      lengths[i] = wanted.length;
    } else if (
      shortens(word, wanted) &&
      !words.slice(i + 1).some((later) => later.startsWith(wanted))
    ) {
      lengths[i] = word.length;
    } else {
      return;
    }
    next += 1;
  });
  return lengths;
}

/**
 * A suggestion's name in runs, marking what was typed of each word, in
 * order: "1 east ed" marks "1", "East" and "Ed" in "1 East Edenton
 * Street", and only "1" and "East" in "1 East Denton Street", which sets
 * the two apart at a glance.
 */
export function typedParts(name: string, query: string): Part[] {
  const typed = query
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const words = [...name.matchAll(/[^\s,]+/g)];
  const lengths = typedLengths(
    words.map((word) => word[0].toLowerCase()),
    typed,
  );
  const parts: Part[] = [];
  let at = 0;
  words.forEach((word, i) => {
    const length = lengths[i] ?? 0;
    if (length === 0) return;
    if (word.index > at) {
      parts.push({ text: name.slice(at, word.index), at, typed: false });
    }
    const end = word.index + length;
    parts.push({
      text: name.slice(word.index, end),
      at: word.index,
      typed: true,
    });
    at = end;
  });
  if (at < name.length) parts.push({ text: name.slice(at), at, typed: false });
  return parts;
}
