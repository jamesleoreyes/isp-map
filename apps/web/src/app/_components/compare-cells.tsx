"use client";

import type { Filter } from "@isp-map/core";
import type { ReactNode, Ref } from "react";
import type { Isp, Judged } from "../_lib/compare-entries";
import type { Compared } from "../_lib/use-compared";
import { Headline } from "./cell-panel";
import { PanelHeader } from "./panel-parts";
import { precision, problemOf } from "./place-panel";
import type { ItemProps } from "./provider-item";
import { CellIspRow, OfferRow, SatelliteRow } from "./provider-rows";
import { ProviderSkeleton } from "./provider-skeleton";

/*
 * The cells of the places compared side by side: a place's head, what its
 * providers are for, and each provider at it, as its own panel shows them.
 */

/** A place's column, as each of its cells knows it, and whether a swap is aimed at its place. */
export type Column = { place: Compared; aimed: boolean };

// A cell comes in softly, as its place or its row does, and dims while a
// swap is aimed at its place. What's in it fades while its place's answer
// is the last one, kept on screen while the new one loads.
const CELL =
  "px-3.5 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[aimed=true]:opacity-35";
const HEAD =
  "px-3.5 pb-3 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[aimed=true]:opacity-35";
const INSIDE =
  "h-full transition-opacity duration-150 ease-out data-stale:opacity-60 data-stale:delay-150";
const LINED =
  "h-full border-t transition-opacity duration-150 ease-out data-stale:opacity-60 data-stale:delay-150";

/** A place's cell in a row of the comparison, under a line unless it heads its part. */
export function Cell({
  column: { place, aimed },
  line,
  children,
}: {
  column: Column;
  line: boolean;
  children?: ReactNode;
}) {
  return (
    <div data-place={place.pin.key} data-aimed={aimed} className={CELL}>
      <div
        data-stale={place.stale || undefined}
        className={line ? LINED : INSIDE}
      >
        {children}
      </div>
    </div>
  );
}

/** A place's head: its letter, name and detail, and the × that takes it out of the comparison. */
export function HeadCell({
  column: { place, aimed },
  headRef,
  onRemove,
}: {
  column: Column;
  headRef: Ref<HTMLDivElement>;
  onRemove: (key: string) => void;
}) {
  return (
    <div
      ref={headRef}
      data-place={place.pin.key}
      data-aimed={aimed}
      className={HEAD}
    >
      <PanelHeader
        letter={place.letter}
        title={place.title}
        detail={place.detail}
        busy={place.stale}
        level="h3"
        closeLabel={`Take ${place.title} out`}
        onClose={() => onRemove(place.pin.key)}
      />
    </div>
  );
}

const NONE = "text-muted-foreground text-sm";

/**
 * What a place's providers are for, over them: a hexagon's share of homes
 * the filters reach, or which homes an address's offers are for, and a
 * note where no ground provider reports service. While its answer is on
 * its way, rows stand in for its providers; if it can't be had, it says so.
 */
export function LeadCell({
  place: { pin, answer, error },
  filter,
  ispNames,
}: {
  place: Compared;
  filter: Filter;
  ispNames: readonly string[];
}) {
  if (!answer) {
    if (!error) {
      const label =
        pin.kind === "place" ? "Looking up this address" : "Loading this area";
      return <ProviderSkeleton label={label} />;
    }
    const why =
      pin.kind === "place"
        ? problemOf(error)
        : "This area couldn't be loaded right now.";
    return <p className="pb-3 text-sm">{why}</p>;
  }
  if (answer.kind === "cell") {
    const { cell, isps } = answer.data;
    return (
      <div className="flex flex-col gap-3 pb-3">
        <Headline cell={cell} filter={filter} ispNames={ispNames} />
        {isps.length === 0 && (
          <p className={NONE}>No ground provider reports service here.</p>
        )}
      </div>
    );
  }
  const { place, offers } = answer.data;
  return (
    <div className="flex flex-col gap-3 pb-3">
      <p className="text-sm">{precision(answer.data)}</p>
      {place.kind !== "cell" && offers.length === 0 && (
        <p className={NONE}>
          No ground provider reports service for these homes.
        </p>
      )}
    </div>
  );
}

/** A provider at a place, as the place's own panel lists it. */
function Entry({
  judged: { entry, miss, quote },
  filter,
  item,
}: {
  judged: Judged;
  filter: Filter;
  item: ItemProps;
}) {
  const meets = miss === null;
  if (entry.kind === "cell") {
    return (
      <CellIspRow
        isp={entry.item}
        of={entry.of}
        meets={meets}
        quote={quote}
        filter={filter}
        item={item}
      />
    );
  }
  const own = { isp: entry.isp, meets, quote, item };
  if (entry.kind === "offers") {
    return <OfferRow {...own} offers={entry.offers} of={entry.of} />;
  }
  return <SatelliteRow {...own} offers={entry.offers} />;
}

/**
 * A provider's cell at a place: the provider as the place's panel lists
 * it, opening and closing with its row; a quiet dash where the place has
 * none of it; and nothing where the place has no list of its kind, as a
 * hexagon has none of providers nearby. Each says its place's letter to
 * screen readers, which read the comparison a row at a time: a provider's
 * inside its button, so moving from button to button names each place.
 */
export function EntryCell({
  judged,
  has,
  isp,
  letter,
  filter,
  item,
}: {
  judged: Judged | null;
  /** Whether the place has a list of the row's kind. */
  has: boolean;
  isp: Isp;
  letter: string;
  filter: Filter;
  item: ItemProps;
}) {
  if (judged) {
    return <Entry judged={judged} filter={filter} item={{ ...item, letter }} />;
  }
  if (!has) return null;
  return (
    <p className="py-3.5 text-base text-muted-foreground leading-snug">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{`${letter}: no ${isp.name}`}</span>
    </p>
  );
}
