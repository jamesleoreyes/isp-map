"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer, LookupAnswer } from "@isp-map/validation";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { cellQuery, lastCellAnswer, lookupQuery } from "./api";
import { type AreaNames, areaShort, areaTitle, cellDetail } from "./area-names";
import type { Answer } from "./compare-entries";
import { cellSummary, placeSummary, type Summary } from "./compare-summary";
import type { Pin } from "./pins";
import { cellAreaQuery, middleOf } from "./use-cell-satellite";

type Shown = { answer: Answer | null; error: Error | null };

/** A place compared, as the panel shows it and the map marks it. */
export type Compared = Shown & {
  pin: Pin;
  letter: string;
  title: string;
  /** What its panel says under its title: an address's town, or a hexagon's homes and size. */
  detail: string | null;
  /** Its name in a word or two, for a tab: an address's first line, or a hexagon's neighborhood or postcode. */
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

/** Only the current query can supply a pin's provider list and percentage. */
function shownOf(
  pin: Pin,
  result: { data?: unknown; error: Error | null } | undefined,
): Shown {
  if (!result?.data) return { answer: null, error: result?.error ?? null };
  const answer: Answer =
    pin.kind === "place"
      ? { kind: "place", data: result.data as LookupAnswer }
      : { kind: "cell", data: result.data as CellAnswer };
  return { answer, error: null };
}

/** An address compared, by its own name. */
function placeCompared(
  pin: Extract<Pin, { kind: "place" }>,
  letter: string,
  shown: Shown,
  filter: Filter,
): Compared {
  const { answer } = shown;
  return {
    ...shown,
    pin,
    letter,
    title: pin.place.name,
    detail: pin.place.detail || null,
    short: pin.place.name,
    summary:
      answer?.kind === "place" ? placeSummary(answer.data, filter) : null,
    point: { lng: pin.place.lng, lat: pin.place.lat },
    boundary: null,
  };
}

/** A hexagon compared, by the names around its middle, once its answer and they are in. */
function cellCompared(
  pin: Pin,
  letter: string,
  shown: Shown,
  names: AreaNames | null,
  cell: CellAnswer["cell"] | undefined,
  filter: Filter,
): Compared {
  const data = shown.answer?.kind === "cell" ? shown.answer.data : null;
  const known = cell ? names : null;
  const resolution = cell?.resolution ?? 0;
  return {
    ...shown,
    pin,
    letter,
    title: areaTitle(known, resolution),
    detail: cell ? cellDetail(cell, known) : null,
    short: areaShort(known, resolution),
    summary: data ? cellSummary(data, filter) : null,
    point: cell ? middleOf(cell.boundary) : null,
    boundary: cell?.boundary ?? null,
  };
}

/**
 * The places compared, each with what it offers and where it is, from the
 * same questions their panels asked, which are most often still in memory,
 * and the place waiting to be swapped in, if one is. A hexagon goes by the
 * neighborhood or town around its middle.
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

/** Each pin with what it offers and where it is, by the letter it goes by. */
function useEachPin(
  pins: readonly Pin[],
  vintage: string,
  filter: Filter,
): Compared[] {
  const client = useQueryClient();
  const results = useQueries({
    queries: pins.map((pin) => answerQuery(pin, vintage, filter)),
  });
  const shown = pins.map((pin, i) => shownOf(pin, results[i]));
  // A cell's geometry and name stay valid across filter changes.
  const cells = pins.map((pin, i) => {
    if (pin.kind !== "cell") return undefined;
    const answer = shown[i]?.answer;
    return answer?.kind === "cell"
      ? answer.data.cell
      : lastCellAnswer(client, vintage, pin.h3)?.cell;
  });
  const around = useQueries({
    queries: pins.map((pin, i) =>
      cellAreaQuery(pin.kind === "cell" ? pin.h3 : "", cells[i]?.boundary),
    ),
  });
  return pins.map((pin, i) => {
    const { letter } = pin;
    const one = shown[i] ?? { answer: null, error: null };
    if (pin.kind === "place") return placeCompared(pin, letter, one, filter);
    const names = around[i]?.data ?? null;
    return cellCompared(pin, letter, one, names, cells[i], filter);
  });
}
