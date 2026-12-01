"use client";

import type { Filter } from "@isp-map/core";
import { Separator } from "@isp-map/ui/components/separator";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import type { ComponentProps } from "react";
import type { ColorBy } from "../_lib/map-colors";
import { AddressSearch } from "./address-search";
import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { MapCard } from "./map-card";
import { ThemeSwitch } from "./theme-switch";

type SearchProps = ComponentProps<typeof AddressSearch>;

/** The search and the filters: the whole bar on a wide screen, one line that opens it on a narrow one. */
export function SearchCard({
  near,
  onPick,
  filter,
  onChange,
  isps,
  area,
  ispNames,
  colorBy,
  onColorBy,
}: {
  near: SearchProps["near"];
  onPick: SearchProps["onPick"];
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  ispNames: readonly string[];
  colorBy: ColorBy;
  onColorBy: (next: ColorBy) => void;
}) {
  return (
    <MapCard className="top-3 left-3 flex w-[min(30rem,calc(100%-1.5rem))] flex-col gap-3 lg:max-h-[calc(100dvh-16rem)]">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <AddressSearch near={near} onPick={onPick} />
        </div>
        <ThemeSwitch />
      </div>
      <div className="hidden lg:flex lg:min-h-0 lg:flex-col lg:gap-4">
        <Separator />
        <h2 className="sr-only">Filters</h2>
        {/* On a short screen the filters scroll, rather than run under the legend. */}
        <div className="-mx-3.5 -my-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-1">
          <FilterBar
            filter={filter}
            onChange={onChange}
            isps={isps}
            area={area}
            colorBy={colorBy}
            onColorBy={onColorBy}
          />
        </div>
      </div>
      <div className="lg:hidden">
        <FilterSheet
          filter={filter}
          onChange={onChange}
          isps={isps}
          area={area}
          ispNames={ispNames}
          colorBy={colorBy}
          onColorBy={onColorBy}
        />
      </div>
    </MapCard>
  );
}
