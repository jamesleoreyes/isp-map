import { cellArea, homesWord } from "./offers.ts";

/**
 * What Mapbox's geocoder names around a hexagon's middle: the neighborhood
 * it's in, if it's in one, its town and postcode, and its state's postal
 * code, which says whose satellite offers it has. Like any of Mapbox's
 * answers, it stays in the page's memory only.
 */
export type AreaNames = {
  neighborhood: string | null;
  town: string | null;
  postcode: string | null;
  state: string | null;
};

/** A place the geocoder found at a point, by its type and name, and the town, postcode and state it's in. */
export type Found = {
  type: string;
  name: string;
  town: string | null;
  postcode: string | null;
  state: string | null;
};

/**
 * The names around a point, from what the geocoder found there: the
 * neighborhood the point is in, if it's in one, and its postcode, either
 * of which knows the town and the state. Null when it found neither.
 */
export function areaNamesOf(found: readonly Found[]): AreaNames | null {
  const hood = found.find((place) => place.type === "neighborhood");
  const postcode = found.find((place) => place.type === "postcode");
  if (!hood && !postcode) return null;
  return {
    neighborhood: hood?.name ?? null,
    town: hood?.town ?? postcode?.town ?? null,
    postcode: postcode?.name ?? hood?.postcode ?? null,
    state: hood?.state ?? postcode?.state ?? null,
  };
}

/**
 * The coarsest hexagon that goes by its neighborhood and postcode: one at
 * resolution 7 is about 2 sq mi. A coarser one spans many of them, so it
 * goes by the town at its middle.
 */
const NAMED_CLOSELY = 7;

/** Where a hexagon is, in words: its neighborhood and town, or else its town and state, or else its postcode. */
function whereWords(names: AreaNames, resolution: number): string | null {
  const { neighborhood, town, postcode, state } = names;
  const close = resolution >= NAMED_CLOSELY;
  if (close && neighborhood) {
    return town && town !== neighborhood
      ? `${neighborhood}, ${town}`
      : neighborhood;
  }
  if (town) return state ? `${town}, ${state}` : town;
  return close ? postcode : null;
}

/**
 * A hexagon's title, which says it's an area, not the whole town or
 * postcode it's in: "Area in Dilworth, Charlotte", or "Area in Charlotte,
 * NC" outside a neighborhood, and "Area around Charlotte, NC" for one too
 * big for either. "This area" until Mapbox names it.
 */
export function areaTitle(names: AreaNames | null, resolution: number): string {
  const where = names ? whereWords(names, resolution) : null;
  if (!where) return "This area";
  return resolution >= NAMED_CLOSELY
    ? `Area in ${where}`
    : `Area around ${where}`;
}

/** A hexagon's name in a word or two, for a tab: its neighborhood, or else its postcode, or else its town. */
export function areaShort(names: AreaNames | null, resolution: number): string {
  if (resolution < NAMED_CLOSELY) return names?.town || "This area";
  return names?.neighborhood || names?.postcode || names?.town || "This area";
}

/**
 * What a hexagon's panel says under its title: its homes and its size,
 * then, for one small enough, the postcode it's in, unless the title is
 * that postcode already. "422 homes · about 0.3 sq mi · in 28209".
 */
export function cellDetail(
  cell: { homes: number; resolution: number },
  names: AreaNames | null,
): string {
  const postcode = names?.postcode ?? null;
  const context =
    names &&
    postcode &&
    cell.resolution >= NAMED_CLOSELY &&
    whereWords(names, cell.resolution) !== postcode
      ? `in ${postcode}`
      : null;
  return [homesWord(cell.homes), cellArea(cell.resolution), context]
    .filter(Boolean)
    .join(" · ");
}
