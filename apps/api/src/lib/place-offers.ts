import type { BlockOffer } from "@isp-map/db";

/** One provider's offer over one technology, for the homes of a place. */
export type UnitOffer = {
  ispId: number;
  tech: number;
  maxDown: number;
  maxUp: number;
  lowLatency: boolean;
  homes: number;
};

/** The rows a place's offers come from, and how fine they are. */
export type Unit = { kind: "blockCell" | "block"; rows: BlockOffer[] };

/**
 * The unit a place's offers are for: its block's part inside its cell when
 * any of the block's homes are there, else its whole block. Null when the
 * block has no homes at all.
 */
export function placeUnit(
  rows: readonly BlockOffer[],
  h3: string,
): Unit | null {
  if (rows.length === 0) return null;
  const inCell = rows.filter((row) => row.h3 === h3);
  return inCell.length > 0
    ? { kind: "blockCell", rows: inCell }
    : { kind: "block", rows: [...rows] };
}

const fastestFirst = (a: UnitOffer, b: UnitOffer) =>
  b.maxDown - a.maxDown || b.maxUp - a.maxUp || b.homes - a.homes;

/**
 * A unit's homes, and each provider's offer over each technology in it,
 * put together across the unit's cells: a home is in one cell only, so
 * homes add up, and the speeds are the fastest of any.
 */
export function unitOffers(rows: readonly BlockOffer[]): {
  homes: number;
  offers: UnitOffer[];
} {
  let homes = 0;
  const offers = new Map<string, UnitOffer>();
  for (const row of rows) {
    if (row.ispId === 0) {
      homes += row.homes;
      continue;
    }
    const key = `${row.ispId}:${row.tech}`;
    const known = offers.get(key);
    if (!known) {
      offers.set(key, {
        ispId: row.ispId,
        tech: row.tech,
        maxDown: row.maxDown ?? 0,
        maxUp: row.maxUp ?? 0,
        lowLatency: row.lowLatency ?? false,
        homes: row.homes,
      });
      continue;
    }
    known.maxDown = Math.max(known.maxDown, row.maxDown ?? 0);
    known.maxUp = Math.max(known.maxUp, row.maxUp ?? 0);
    known.lowLatency = known.lowLatency && (row.lowLatency ?? false);
    known.homes += row.homes;
  }
  return { homes, offers: [...offers.values()].sort(fastestFirst) };
}
