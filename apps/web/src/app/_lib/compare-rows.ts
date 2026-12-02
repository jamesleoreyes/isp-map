import {
  faster,
  type Isp,
  type Judged,
  type Speed,
} from "./compare-entries.ts";
import type { Miss } from "./prices.ts";

/**
 * A row of the comparison: one provider, its entry at each place, in the
 * places' order, null where it has none, and what orders it: the best it
 * reaches at any place, and the lowest price it's quoted at any.
 */
export type Row = {
  isp: Isp;
  cells: (Judged | null)[];
  best: Speed;
  price: number | null;
};

/**
 * A part of the comparison, such as its satellite offers: which places
 * have a list of it, and its rows, those that meet the filters at some
 * place, then those that meet them at none, with why those miss.
 */
export type Split = {
  has: boolean[];
  met: Row[];
  short: Row[];
  why: Set<Miss>;
};

function rowOf(isp: Isp, cells: (Judged | null)[]): Row {
  let best: Speed = { down: 0, up: 0 };
  let price: number | null = null;
  for (const cell of cells) {
    if (!cell) continue;
    if (faster(cell.best, best) > 0) best = cell.best;
    const monthly = cell.quote?.plan.monthly;
    if (monthly !== undefined && (price === null || monthly < price)) {
      price = monthly;
    }
  }
  return { isp, cells, best, price };
}

/** The cheapest first, with those that have no price last. */
function cheaper(a: Row, b: Row): number {
  if (a.price === b.price) return 0;
  if (a.price === null) return 1;
  if (b.price === null) return -1;
  return a.price - b.price;
}

/**
 * Rows in the comparison's order: the fastest first, by the best download,
 * then upload, a provider reaches at any place, or the cheapest first, by
 * the lowest price it's quoted at any; then by name.
 */
function inOrder(rows: Row[], byPrice: boolean): Row[] {
  return rows.sort(
    (a, b) =>
      (byPrice ? cheaper(a, b) : 0) ||
      faster(b.best, a.best) ||
      a.isp.name.localeCompare(b.isp.name),
  );
}

const meets = (row: Row) => row.cells.some((cell) => cell && !cell.miss);

/**
 * A part's rows, from each place's entries in it, weighed, or null where a
 * place has no list of it: one row to each provider, in one order for
 * every place.
 */
export function mergeRows(
  places: readonly (readonly Judged[] | null)[],
  byPrice: boolean,
): Split {
  const cells = new Map<number, { isp: Isp; cells: (Judged | null)[] }>();
  places.forEach((judged, i) => {
    for (const one of judged ?? []) {
      const { isp } = one.entry;
      const row = cells.get(isp.id) ?? { isp, cells: places.map(() => null) };
      row.cells[i] = one;
      cells.set(isp.id, row);
    }
  });
  const rows = inOrder(
    [...cells.values()].map((row) => rowOf(row.isp, row.cells)),
    byPrice,
  );
  const short = rows.filter((row) => !meets(row));
  const why = new Set(
    short.flatMap((row) => row.cells.flatMap((cell) => cell?.miss ?? [])),
  );
  return {
    has: places.map((judged) => judged !== null),
    met: rows.filter(meets),
    short,
    why,
  };
}

/** How many providers a part has rows for. */
export function rowsOf(split: Split): number {
  return split.met.length + split.short.length;
}

/** Whether any of a part's providers has bars: a hexagon's, of its homes. */
export function hasBars(split: Split): boolean {
  return [...split.met, ...split.short].some((row) =>
    row.cells.some(
      (cell) => cell?.entry.kind === "cell" && cell.entry.of !== null,
    ),
  );
}

/**
 * Each provider's place in the comparison's order, for a place's own
 * lists to keep to, from its parts in order: one first in an earlier part
 * keeps its place there.
 */
export function rankOf(parts: readonly Split[]): (ispId: number) => number {
  const ranks = new Map<number, number>();
  for (const part of parts) {
    for (const row of [...part.met, ...part.short]) {
      if (!ranks.has(row.isp.id)) ranks.set(row.isp.id, ranks.size);
    }
  }
  return (ispId) => ranks.get(ispId) ?? ranks.size;
}
