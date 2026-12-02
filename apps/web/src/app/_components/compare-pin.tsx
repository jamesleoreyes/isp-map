"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { cellQuery } from "../_lib/api";
import type { Compared } from "../_lib/use-compared";
import { CellPanel } from "./cell-panel";
import { ComparedPanel, type SharedOrder } from "./letter";
import { PlacePanel } from "./place-panel";

/** What every panel of a comparison reads: the release, and the filter it's answered for. */
export type PanelData = {
  vintage: string;
  asOf: string;
  filter: Filter;
  ispNames: readonly string[];
};

/**
 * A hexagon's panel, for its own answer. A changed filter keeps the last
 * answer on screen, faded, while the new one loads, as the panel for what's
 * picked does.
 */
function CellPinPanel({
  h3,
  data,
  onRemove,
}: {
  h3: string;
  data: PanelData;
  onRemove: () => void;
}) {
  const cell = useQuery({
    ...cellQuery(data.vintage, h3, data.filter),
    enabled: data.vintage !== "",
    placeholderData: (previous) => previous,
  });
  return (
    <CellPanel
      vintage={data.vintage}
      answer={cell.data}
      stale={cell.isPlaceholderData}
      failed={cell.isError}
      filter={data.filter}
      ispNames={data.ispNames}
      asOf={data.asOf}
      onClose={onRemove}
    />
  );
}

/**
 * A place compared, in the panel it has when it's picked, with the same
 * providers, logos and bars, in the order the comparison keeps, headed
 * with its letter and name; its × takes it out of the comparison.
 */
export function PinPanel({
  compared,
  data,
  order,
  onRemove,
}: {
  compared: Compared;
  data: PanelData;
  order: SharedOrder;
  onRemove: (key: string) => void;
}) {
  const { pin, letter, title } = compared;
  const remove = () => onRemove(pin.key);
  return (
    <ComparedPanel value={{ letter, title, order }}>
      {pin.kind === "place" ? (
        <PlacePanel
          vintage={data.vintage}
          place={pin.place}
          filter={data.filter}
          asOf={data.asOf}
          onClose={remove}
        />
      ) : (
        <CellPinPanel h3={pin.h3} data={data} onRemove={remove} />
      )}
    </ComparedPanel>
  );
}
