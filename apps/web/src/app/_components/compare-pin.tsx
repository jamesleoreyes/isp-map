"use client";

import type { Filter } from "@isp-map/core";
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
        <CellPanel
          {...data}
          tile={pin.tile}
          answer={
            compared.answer?.kind === "cell" ? compared.answer.data : undefined
          }
          failed={!!compared.error}
          onClose={remove}
        />
      )}
    </ComparedPanel>
  );
}
