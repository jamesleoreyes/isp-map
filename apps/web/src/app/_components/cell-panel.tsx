"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { useState } from "react";
import { filterPhrase } from "../_lib/describe";
import { cellArea, homesWord, percent } from "../_lib/offers";
import { FinePrint, Loading, PanelShell } from "./panel-parts";
import { CellIspList } from "./provider-lists";
import { SortToggle } from "./sort-toggle";

function CellDetails({
  answer,
  filter,
  ispNames,
}: {
  answer: CellAnswer;
  filter: Filter;
  ispNames: readonly string[];
}) {
  const { cell, isps } = answer;
  const [byPrice, setByPrice] = useState(false);
  return (
    <>
      <p className="text-sm">
        {percent(cell.matched, cell.homes)} of these homes{" "}
        {filterPhrase(filter, ispNames)}.
      </p>
      {isps.length > 1 && (
        <SortToggle
          first="Most homes"
          byPrice={byPrice}
          onChange={setByPrice}
        />
      )}
      {isps.length > 0 ? (
        <CellIspList
          isps={isps}
          of={cell.homes}
          filter={filter}
          byPrice={byPrice}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          No ground provider reports service here.
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        Satellite is reported nearly everywhere. Search for an address to see
        its offers.
      </p>
    </>
  );
}

/** A hexagon someone clicked: its homes, and every ground provider in it. */
export function CellPanel({
  answer,
  stale,
  failed,
  filter,
  ispNames,
  asOf,
  onClose,
}: {
  answer: CellAnswer | undefined;
  /** Whether the answer is the last one, kept on screen while the new one loads. */
  stale: boolean;
  failed: boolean;
  filter: Filter;
  ispNames: readonly string[];
  asOf?: string;
  onClose: () => void;
}) {
  const detail = answer
    ? `${homesWord(answer.cell.homes)} in ${cellArea(answer.cell.resolution)}`
    : undefined;
  return (
    <PanelShell
      title="This area"
      detail={detail}
      busy={stale}
      onClose={onClose}
    >
      {answer ? (
        // A quick answer swaps in place; a slow one fades the last a little first.
        <div
          aria-busy={stale || undefined}
          data-stale={stale || undefined}
          className="flex flex-col gap-3 transition-opacity duration-150 ease-out data-stale:opacity-60 data-stale:delay-150"
        >
          <CellDetails answer={answer} filter={filter} ispNames={ispNames} />
        </div>
      ) : failed ? (
        <p className="text-sm">This area couldn't be loaded right now.</p>
      ) : (
        <Loading label="Loading this area" />
      )}
      <FinePrint asOf={asOf} />
    </PanelShell>
  );
}
