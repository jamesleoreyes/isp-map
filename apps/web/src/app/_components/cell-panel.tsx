"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer, SatelliteOffer } from "@isp-map/validation";
import { useState } from "react";
import { filterPhrase } from "../_lib/describe";
import { cellArea, homesWord, percent } from "../_lib/offers";
import { useCellSatellite } from "../_lib/use-cell-satellite";
import { FinePrint, Loading, PanelShell, Section } from "./panel-parts";
import { CellIspList, SatelliteList } from "./provider-lists";
import { SortToggle } from "./sort-toggle";

/**
 * A hexagon's homes and providers, laid out as an address's are: what
 * share of its homes the filter reaches, its ground providers the fastest
 * first, then the satellite offers of its state.
 */
function CellDetails({
  answer,
  satellite,
  filter,
  ispNames,
}: {
  answer: CellAnswer;
  satellite: readonly SatelliteOffer[];
  filter: Filter;
  ispNames: readonly string[];
}) {
  const { cell, isps } = answer;
  const [byPrice, setByPrice] = useState(false);
  const lists = { filter, byPrice };
  return (
    <>
      <p className="text-sm">
        <span className="font-semibold tabular-nums">
          {percent(cell.matched, cell.homes)}
        </span>{" "}
        of these homes {filterPhrase(filter, ispNames)}.
      </p>
      {isps.length + satellite.length > 1 && (
        <SortToggle first="Fastest" byPrice={byPrice} onChange={setByPrice} />
      )}
      {isps.length > 0 ? (
        <CellIspList isps={isps} of={cell.homes} {...lists} />
      ) : (
        <p className="text-muted-foreground text-sm">
          No ground provider reports service here.
        </p>
      )}
      {satellite.length > 0 && (
        <Section title="Satellite" count={satellite.length}>
          <SatelliteList offers={satellite} {...lists} />
        </Section>
      )}
    </>
  );
}

/** A hexagon someone clicked: its homes, every ground provider in it, and its state's satellite offers. */
export function CellPanel({
  vintage,
  answer,
  stale,
  failed,
  filter,
  ispNames,
  asOf,
  onClose,
}: {
  vintage: string;
  answer: CellAnswer | undefined;
  /** Whether the answer is the last one, kept on screen while the new one loads. */
  stale: boolean;
  failed: boolean;
  filter: Filter;
  ispNames: readonly string[];
  asOf?: string;
  onClose: () => void;
}) {
  const satellite = useCellSatellite(vintage, answer?.cell);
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
          <CellDetails
            answer={answer}
            satellite={satellite.data ?? []}
            filter={filter}
            ispNames={ispNames}
          />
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
