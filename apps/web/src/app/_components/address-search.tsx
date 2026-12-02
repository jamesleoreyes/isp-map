"use client";

import {
  Combobox,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxStatus,
} from "@isp-map/ui/components/combobox";
import { Spinner } from "@isp-map/ui/components/spinner";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import {
  type Suggestion,
  searchPlaces,
  suggestionLabel,
} from "../_lib/geocode";
import { useDebounced } from "../_lib/use-debounced";
import { SEARCH_ID } from "../_lib/use-page-keys";

const MIN_LETTERS = 3;

function statusOf(
  search: { isFetching: boolean; isError: boolean },
  count: number,
  waiting: boolean,
): ReactNode {
  if (waiting) return `Type ${MIN_LETTERS} or more letters.`;
  if (search.isError) return "Search isn't working right now.";
  if (search.isFetching && count === 0) {
    return (
      <span className="flex items-center justify-between gap-2">
        Searching
        <Spinner className="size-4" />
      </span>
    );
  }
  return count === 0 ? "No places match." : null;
}

/** The places that match what's typed, under a word on how the search is going. */
function Suggestions({ status, busy }: { status: ReactNode; busy: boolean }) {
  return (
    <ComboboxPopup aria-busy={busy || undefined}>
      {status && (
        <ComboboxStatus className="text-muted-foreground">
          {status}
        </ComboboxStatus>
      )}
      <ComboboxList>
        {(place: Suggestion) => (
          <ComboboxItem key={place.id} value={place}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{place.name}</span>
              {place.detail && (
                <span className="truncate text-muted-foreground text-xs">
                  {place.detail}
                </span>
              )}
            </span>
          </ComboboxItem>
        )}
      </ComboboxList>
    </ComboboxPopup>
  );
}

/**
 * The place last found, kept apart from the box's value, which editing the
 * text can empty, so the × still knows which place it's clearing.
 */
function useFound(
  onPick: (place: Suggestion) => void,
  onClear?: (found: Suggestion | null) => void,
) {
  const found = useRef<Suggestion | null>(null);
  return {
    pick(place: Suggestion) {
      found.current = place;
      onPick(place);
    },
    clear() {
      onClear?.(found.current);
      found.current = null;
    },
  };
}

/**
 * The search box. What someone types goes to Mapbox for suggestions; a
 * picked address is looked up, and a wider place is shown on the map. Its
 * × clears it, and says which place it had found.
 */
export function AddressSearch({
  near,
  onPick,
  onClear,
}: {
  /** Where the map is, so nearby places come first. */
  near: () => { lng: number; lat: number } | null;
  onPick: (place: Suggestion) => void;
  onClear?: (found: Suggestion | null) => void;
}) {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const found = useFound(onPick, onClear);
  const query = useDebounced(text.trim(), 250);
  const asking =
    query.length >= MIN_LETTERS &&
    (!picked || query !== suggestionLabel(picked));
  const search = useQuery({
    queryKey: ["places", query],
    queryFn: ({ signal }) => searchPlaces(query, near(), signal),
    enabled: asking,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    gcTime: 60_000,
  });
  const items = asking ? (search.data ?? []) : [];
  const status = statusOf(
    search,
    items.length,
    text.trim().length < MIN_LETTERS,
  );
  return (
    <Combobox
      items={items}
      filter={null}
      value={picked}
      onValueChange={(place: Suggestion | null) => {
        setPicked(place);
        if (place) found.pick(place);
      }}
      inputValue={text}
      onInputValueChange={setText}
      itemToStringLabel={suggestionLabel}
      isItemEqualToValue={(a: Suggestion, b: Suggestion) => a.id === b.id}
    >
      <ComboboxInput
        id={SEARCH_ID}
        aria-label="Search for an address"
        placeholder="Search for an address"
        size="lg"
        startAddon={<SearchIcon aria-hidden="true" />}
        showTrigger={false}
        showClear
        clearProps={{ "aria-label": "Clear search", onClick: found.clear }}
      />
      {text.trim() !== "" && (
        <Suggestions status={status} busy={search.isFetching} />
      )}
    </Combobox>
  );
}
