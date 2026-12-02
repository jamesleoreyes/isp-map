"use client";

import type { Filter } from "@isp-map/core";
import {
  Collapsible,
  CollapsiblePanel,
} from "@isp-map/ui/components/collapsible";
import { type ReactNode, useState } from "react";
import { type Row, rowsOf, type Split } from "../_lib/compare-rows";
import { shortOfFilter } from "../_lib/describe";
import { useSatelliteOpen } from "../_lib/use-remembered-open";
import { Cell, type Column, EntryCell } from "./compare-cells";
import { SectionTrigger } from "./panel-parts";
import { ProviderSkeleton } from "./provider-skeleton";

/*
 * The parts of the places compared side by side, each a row to a provider
 * across the places: their ground providers, those an address has nearby,
 * and their satellite offers.
 */

/** A row across the places, on the grid's own columns, a line between them. */
export const ACROSS = "col-span-full grid grid-cols-subgrid divide-x";

/** A part of the comparison, its places' columns, and what weighs its rows. */
export type Part = {
  split: Split;
  columns: readonly Column[];
  filter: Filter;
  limit: number | null;
};

/**
 * A provider's row: its cell at each place, which opens and closes as one,
 * so what it comes to at each place reads side by side.
 */
function ProviderRow({
  row,
  has,
  columns,
  filter,
  line,
}: {
  row: Row;
  has: readonly boolean[];
  columns: readonly Column[];
  filter: Filter;
  line: boolean;
}) {
  const [open, setOpen] = useState(false);
  const item = { as: "div" as const, open, onOpenChange: setOpen };
  return (
    <div className={ACROSS}>
      {columns.map((column, i) => (
        <Cell
          key={column.place.pin.key}
          column={column}
          line={line && (has[i] ?? false)}
        >
          <EntryCell
            judged={row.cells[i] ?? null}
            has={has[i] ?? false}
            isp={row.isp}
            letter={column.place.letter}
            filter={filter}
            item={item}
          />
        </Cell>
      ))}
    </div>
  );
}

/**
 * A part's rows: those that meet the filters at any place, then, under a
 * heading that says why, those that meet them at none. A row keeps its
 * place, and whether it's open, as the filters move it between them.
 */
export function PartRows({ split, columns, filter, limit }: Part) {
  const rowOf = (row: Row, line: boolean) => (
    <ProviderRow
      key={row.isp.id}
      row={row}
      has={split.has}
      columns={columns}
      filter={filter}
      line={line}
    />
  );
  const rows = split.met.map((row, i) => rowOf(row, i > 0));
  if (split.short.length > 0) {
    rows.push(
      <h3
        key="short"
        className="col-span-full px-3.5 pt-3 pb-1 font-medium text-muted-foreground text-xs"
      >
        {shortOfFilter(filter, split.why, limit)}
      </h3>,
      ...split.short.map((row, i) => rowOf(row, i > 0)),
    );
  }
  return <>{rows}</>;
}

/** A part that opens and closes, under a heading across the places, its rows on the grid's columns. */
function GridSection({
  title,
  count,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  count: number | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className="col-span-full grid grid-cols-subgrid"
    >
      <SectionTrigger
        title={title}
        count={count}
        className="col-span-full mx-3.5 mt-3 w-auto"
      />
      <CollapsiblePanel className="col-span-full grid grid-cols-subgrid">
        {children}
      </CollapsiblePanel>
    </Collapsible>
  );
}

/** The providers an address has nearby, not reported for its homes: closed at first, as in its panel. */
export function NearbySection(part: Part) {
  const count = rowsOf(part.split);
  if (count === 0) return null;
  return (
    <GridSection title="Nearby, not reported for these homes" count={count}>
      <PartRows {...part} />
    </GridSection>
  );
}

/**
 * The places' satellite offers, open until someone closes them, as in
 * their panels. While a hexagon's are on their way, rows stand in for
 * them in its column.
 */
export function SatelliteSection({
  loading,
  ...part
}: Part & { loading: readonly boolean[] }) {
  const [open, setOpen] = useSatelliteOpen();
  const count = rowsOf(part.split);
  const waiting = loading.some(Boolean);
  if (count === 0 && !waiting) return null;
  return (
    <GridSection
      title="Satellite"
      count={waiting ? null : count}
      open={open}
      onOpenChange={setOpen}
    >
      {waiting && (
        <div className={ACROSS}>
          {part.columns.map((column, i) => (
            <Cell key={column.place.pin.key} column={column} line={false}>
              {loading[i] && (
                <ProviderSkeleton rows={2} label="Loading satellite offers" />
              )}
            </Cell>
          ))}
        </div>
      )}
      <PartRows {...part} />
    </GridSection>
  );
}
