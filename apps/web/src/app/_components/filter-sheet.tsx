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
import { describeFilter, filterSummary } from "../_lib/describe";
import { FilterBar } from "./filter-bar";

/**
 * On a narrow screen the filter is one line, which opens the whole filter
 * bar in a sheet. The sheet is modal, so the tap that closes it never picks
 * a hexagon too.
 */
export function FilterSheet({
  filter,
  onChange,
  isps,
  area,
  ispName,
}: {
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  ispName?: string;
}) {
  const summary = filterSummary(filter, ispName);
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
          <DrawerDescription>
            {describeFilter(filter, ispName)}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerPanel>
          <FilterBar
            filter={filter}
            onChange={onChange}
            isps={isps}
            area={area}
          />
        </DrawerPanel>
        <DrawerFooter>
          <DrawerClose render={<Button />}>Show the map</DrawerClose>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  );
}
