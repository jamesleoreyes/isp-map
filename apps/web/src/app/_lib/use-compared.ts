"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer, LookupAnswer } from "@isp-map/validation";
import { useQueries } from "@tanstack/react-query";
import { cellQuery, lookupQuery } from "./api";
import { cellSummary, placeSummary, type Summary } from "./compare-summary";
import type { Pin } from "./pins";
import { cellPlaceQuery, middleOf } from "./use-cell-satellite";

/** The letters the places compared go by, in the panel and on the map. */
export const LETTERS = ["A", "B", "C"] as const;

/** A place compared, as the panel shows it and the map marks it. */
export type Compared = {
  pin: Pin;
  letter: string;
  title: string;
  /** Its name in a word or two, for a tab: an address's first line, or a hexagon's postcode. */
  short: string;
  /** What it offers, once its answer is in. */
  summary: Summary | null;
  /** Where the map marks it: an address's point, or a hexagon's middle. */
  point: { lng: number; lat: number } | null;
  /** A hexagon's outline, which the map draws. */
  boundary: [number, number][] | null;
};

/** The question a pin's panel asked: an address's lookup, or a hexagon's own answer for the filter. */
function answerQuery(pin: Pin, vintage: string, filter: Filter) {
  if (pin.kind === "cell") {
    return { ...cellQuery(vintage, pin.h3, filter), enabled: vintage !== "" };
  }
  const { lat, lng, state } = pin.place;
  return {
    ...lookupQuery(vintage, { lat, lng, ...(state ? { state } : {}) }),
    enabled: vintage !== "",
  };
}

/**
 * The places compared, each with what it offers and where it is, from the
 * same questions their panels asked, which are most often still in memory,
 * and the place waiting to be swapped in, if one is. A hexagon goes by the
 * town and postcode around its middle.
 */
export function useCompared(
  pins: readonly Pin[],
  waiting: Pin | null,
  vintage: string,
  filter: Filter,
): { compared: Compared[]; waiting: Compared | null } {
  const all = useEachPin(waiting ? [...pins, waiting] : pins, vintage, filter);
  return {
    compared: all.slice(0, pins.length),
    waiting: waiting ? (all[pins.length] ?? null) : null,
  };
}

/** Each pin with what it offers and where it is, lettered in order. */
function useEachPin(
  pins: readonly Pin[],
  vintage: string,
  filter: Filter,
): Compared[] {
  const answers = useQueries({
    queries: pins.map((pin) => answerQuery(pin, vintage, filter)),
  });
  // The two kinds of answer are told apart by their pin's kind.
  const cells = pins.map((pin, i) =>
    pin.kind === "cell"
      ? (answers[i]?.data as CellAnswer | undefined)
      : undefined,
  );
  const around = useQueries({
    queries: cells.map((answer) =>
      cellPlaceQuery(answer ? middleOf(answer.cell.boundary) : null),
    ),
  });
  return pins.map((pin, i) => {
    const letter = LETTERS[i] ?? "";
    if (pin.kind === "place") {
      const answer = answers[i]?.data as LookupAnswer | undefined;
      return {
        pin,
        letter,
        title: pin.place.name,
        short: pin.place.name,
        summary: answer ? placeSummary(answer, filter) : null,
        point: { lng: pin.place.lng, lat: pin.place.lat },
        boundary: null,
      };
    }
    const answer = cells[i];
    const town = around[i]?.data;
    return {
      pin,
      letter,
      title: town ? `${town.detail} ${town.name}`.trim() : "This area",
      short: town?.name || "This area",
      summary: answer ? cellSummary(answer, filter) : null,
      point: answer ? middleOf(answer.cell.boundary) : null,
      boundary: answer?.cell.boundary ?? null,
    };
  });
}
