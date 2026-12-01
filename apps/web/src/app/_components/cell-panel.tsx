"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { filterPhrase } from "../_lib/describe";
import { cellArea, homesWord, percent } from "../_lib/offers";
import { CellIspRow, FinePrint, Loading, PanelShell } from "./panel-parts";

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
  return (
    <>
      <p className="text-sm">
        {percent(cell.matched, cell.homes)} of these homes{" "}
        {filterPhrase(filter, ispNames)}.
      </p>
      {isps.length > 0 ? (
        <ul className="divide-y">
          {isps.map((isp) => (
            <CellIspRow
              key={isp.isp.id}
              isp={isp}
              of={cell.homes}
              filter={filter}
            />
          ))}
        </ul>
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
  failed,
  filter,
  ispNames,
  asOf,
  onClose,
}: {
  answer: CellAnswer | undefined;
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
    <PanelShell title="This area" detail={detail} onClose={onClose}>
      {answer ? (
        <CellDetails answer={answer} filter={filter} ispNames={ispNames} />
      ) : failed ? (
        <p className="text-sm">This area couldn't be loaded right now.</p>
      ) : (
        <Loading label="Loading this area" />
      )}
      <FinePrint asOf={asOf} />
    </PanelShell>
  );
}
