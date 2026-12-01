"use client";

import type { Filter } from "@isp-map/core";
import { Button } from "@isp-map/ui/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  DrawerTitle,
  DrawerTrigger,
} from "@isp-map/ui/components/drawer";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import { ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";
import { describeBest, describeFilter, filterSummary } from "../_lib/describe";
import type { ColorBy } from "../_lib/map-colors";
import type { FilterReset } from "../_lib/use-reset-filters";
import { FilterBar } from "./filter-bar";
import { ResetFilters } from "./reset-filters";

/**
 * On a narrow screen the filter is one line, which opens the whole filter
 * bar in a sheet, with Reset at its foot beside the way back to the map.
 * The sheet is modal, so the tap that closes it never picks a hexagon too.
 */
export function FilterSheet({
  filter,
  onChange,
  isps,
  area,
  ispNames,
  colorBy,
  onColorBy,
  reset,
}: {
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  ispNames: readonly string[];
  colorBy: ColorBy;
  onColorBy: (next: ColorBy) => void;
  reset: FilterReset;
}) {
  const summary = filterSummary(filter, ispNames, colorBy);
  const sentence =
    colorBy === "best"
      ? describeBest(filter, ispNames)
      : describeFilter(filter, ispNames);
  return (
    <Drawer>
      <DrawerTrigger
        aria-label={`Filters: ${summary}`}
        render={
          <Button
            variant="outline"
            className="w-full justify-between font-normal transition-[scale] duration-150 ease-out active:scale-[0.96]"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <SlidersHorizontalIcon aria-hidden="true" />
          <span className="truncate">{summary}</span>
        </span>
        <ChevronDownIcon aria-hidden="true" />
      </DrawerTrigger>
      <DrawerPopup showBar>
        <DrawerHeader>
          <DrawerTitle>Filters</DrawerTitle>
          <DrawerDescription>{sentence}</DrawerDescription>
        </DrawerHeader>
        <DrawerPanel>
          <FilterBar
            filter={filter}
            onChange={onChange}
            isps={isps}
            area={area}
            colorBy={colorBy}
            onColorBy={onColorBy}
          />
        </DrawerPanel>
        <DrawerFooter className="flex-row">
          <ResetFilters {...reset} variant="outline" size="default" />
          <DrawerClose render={<Button className="flex-1" />}>
            Show the map
          </DrawerClose>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  );
}
