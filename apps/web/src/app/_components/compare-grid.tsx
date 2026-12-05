"use client";

import { cn } from "@isp-map/ui/lib/utils";
import type { Ref } from "react";
import type { CompareTable } from "../_lib/use-compare-table";
import type { Compared } from "../_lib/use-compared";
import { Cell, type Column, HeadCell, LeadCell } from "./compare-cells";
import {
  ACROSS,
  NearbySection,
  PartRows,
  SatelliteSection,
} from "./compare-parts";
import type { PanelData } from "./compare-pin";
import { FadingScroll } from "./fading-scroll";
import { FinePrint } from "./panel-parts";

/*
 * The places compared side by side, on one grid: a column to each place,
 * as wide as its panel is on its own, or, where they don't all fit so, as
 * narrow as 19rem, to share the room; and a row to each provider, its cell
 * at each place as tall as the tallest, so every provider lines up across
 * the places. The heads stay put over the rows, which scroll as one.
 */
const COLUMNS = [
  "grid-cols-[minmax(19rem,24rem)]",
  "grid-cols-[repeat(2,minmax(19rem,24rem))]",
  "grid-cols-[repeat(3,minmax(19rem,24rem))]",
];

/** The rows under the heads: what each place's providers are for, its ground providers, those nearby, its satellite offers, and where it all comes from. */
function Body({
  columns,
  grid,
  data,
  table,
}: {
  columns: readonly Column[];
  grid: string;
  data: PanelData;
  table: CompareTable;
}) {
  const { filter, ispNames, asOf } = data;
  const part = { columns, filter, limit: table.limit };
  return (
    <div className={cn("grid", grid)}>
      <div className={ACROSS}>
        {columns.map((column) => (
          <Cell key={column.place.pin.key} column={column} line={false}>
            <LeadCell
              place={column.place}
              vintage={data.vintage}
              filter={filter}
              ispNames={ispNames}
            />
          </Cell>
        ))}
      </div>
      <PartRows split={table.ground} {...part} />
      <NearbySection split={table.nearby} {...part} />
      <SatelliteSection
        split={table.satellite}
        loading={table.satelliteLoading}
        {...part}
      />
      <div className="col-span-full max-w-xl px-3.5 pt-3">
        <FinePrint asOf={asOf} />
      </div>
    </div>
  );
}

/** The place whose cell an event is in, if it's in one. */
function placeAt(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>("[data-place]")?.dataset.place ?? null;
}

/**
 * The places compared side by side, in their letters' order: their heads,
 * and under them one row to each provider, in one order for every place,
 * the fastest first or the cheapest, with a quiet dash where a place has
 * none of it. While the pointer or the focus is on a place's cells, the
 * map picks its place out; nothing here takes a click of its own.
 */
export function CompareGrid({
  compared,
  data,
  table,
  aimed,
  onRemove,
  onLight,
  headOf,
}: {
  compared: readonly Compared[];
  data: PanelData;
  table: CompareTable;
  /** The place a swap is aimed at, whose column dims. */
  aimed: string | null;
  onRemove: (key: string) => void;
  onLight: (key: string | null) => void;
  /** Where each place's head is, by its key, to scroll it into view as it joins. */
  headOf: (key: string) => Ref<HTMLDivElement>;
}) {
  const columns = compared.map((place) => ({
    place,
    aimed: aimed === place.pin.key,
  }));
  const grid = COLUMNS[compared.length - 1] ?? "";
  return (
    <section
      aria-label="Places side by side"
      className="flex min-h-0 flex-col"
      onPointerOver={(event) => onLight(placeAt(event.target))}
      onPointerLeave={() => onLight(null)}
      onFocus={(event) => onLight(placeAt(event.target))}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(next)) onLight(null);
      }}
    >
      <div className={cn("grid shrink-0 divide-x", grid)}>
        {columns.map((column) => (
          <HeadCell
            key={column.place.pin.key}
            column={column}
            headRef={headOf(column.place.pin.key)}
            onRemove={onRemove}
          />
        ))}
      </div>
      <FadingScroll className="mx-0">
        <Body columns={columns} grid={grid} data={data} table={table} />
      </FadingScroll>
    </section>
  );
}
