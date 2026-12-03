"use client";

import { Separator } from "@isp-map/ui/components/separator";
import { type ComponentProps, memo } from "react";
import { NARROW, useMediaQuery, WIDE } from "../_lib/use-media-query";
import { AddressSearch } from "./address-search";
import { FadingScroll } from "./fading-scroll";
import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { FiltersHeading } from "./filters-heading";
import { MapCard } from "./map-card";
import { ThemeSwitch } from "./theme-switch";

/**
 * The search and the filters: on a wide screen the whole bar, under a
 * heading that counts what's changed and keeps Reset beside it; on a
 * narrow one a line that opens it in a sheet, which has its own Reset.
 * Both are drawn, the screen's width showing one, until the page knows
 * which it needs (use-media-query.ts); then the other goes, so a phone
 * keeps no hidden bar, and its picker of every provider, drawing again
 * as the map moves.
 */
export const SearchCard = memo(function SearchCard({
  search,
  filters,
}: {
  search: ComponentProps<typeof AddressSearch>;
  filters: ComponentProps<typeof FilterSheet>;
}) {
  const wide = useMediaQuery(WIDE);
  const narrow = useMediaQuery(NARROW);
  return (
    <MapCard
      data-slot="search-card"
      className="top-3 left-3 flex w-[min(30rem,calc(100%-1.5rem))] flex-col gap-3 lg:max-h-[calc(100dvh-16rem)]"
    >
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <AddressSearch {...search} />
        </div>
        <ThemeSwitch />
      </div>
      {!narrow && (
        <div className="hidden lg:flex lg:min-h-0 lg:flex-col lg:gap-3">
          <Separator />
          <FiltersHeading {...filters.reset} />
          {/* On a short screen the filters scroll, rather than run under the legend. */}
          <FadingScroll className="-my-1">
            <div className="px-3.5 py-1">
              <FilterBar {...filters} />
            </div>
          </FadingScroll>
        </div>
      )}
      {!wide && (
        <div className="lg:hidden">
          <FilterSheet {...filters} />
        </div>
      )}
    </MapCard>
  );
});
