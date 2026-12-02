"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type Suggestion, searchPlaces } from "./geocode";
import { useDebounced } from "./use-debounced";

export const MIN_LETTERS = 3;

/**
 * What the search box offers: a place; finding where you are; a search
 * kept from an earlier visit, which runs again; or forgetting those.
 */
export type Choice =
  | { kind: "place"; place: Suggestion; recent?: boolean }
  | { kind: "locate" }
  | { kind: "search"; query: string }
  | { kind: "forget" };

/** A run of choices, under its heading if it has one. */
export type ChoiceGroup = { value: string; label?: string; items: Choice[] };

/** What the search says of itself while it has no places to offer. */
export type SearchStatus = "short" | "searching" | "failed" | "none";

const LOCATE: Choice = { kind: "locate" };
const FORGET: Choice = { kind: "forget" };

/**
 * What a box with nothing new in it offers: finding where you are, the
 * places picked this visit, and what was searched on earlier visits, with
 * the way to forget those.
 */
function startGroups(
  recent: readonly Suggestion[],
  earlier: readonly string[],
): ChoiceGroup[] {
  const groups: ChoiceGroup[] = [{ value: "start", items: [LOCATE] }];
  if (recent.length > 0) {
    groups.push({
      value: "recent",
      label: "Recent",
      items: recent.map((place) => ({ kind: "place", place, recent: true })),
    });
  }
  if (earlier.length > 0) {
    groups.push({
      value: "earlier",
      label: "Earlier searches",
      items: [
        ...earlier.map((query): Choice => ({ kind: "search", query })),
        FORGET,
      ],
    });
  }
  return groups;
}

/**
 * The places that match what's typed, once it's long enough and has
 * settled for a moment; what Mapbox suggests stays in memory, for a
 * minute. A box that's empty, or still shows the place picked, offers to
 * find where you are and the places picked this visit instead.
 */
export function usePlaceSearch({
  text,
  picked,
  recent,
  earlier,
  near,
}: {
  text: string;
  picked: Suggestion | null;
  recent: readonly Suggestion[];
  /** What was searched on earlier visits, kept in this browser. */
  earlier: readonly string[];
  /** Where the map is, so nearby places come first. */
  near: () => { lng: number; lat: number } | null;
}) {
  const typed = text.trim();
  const query = useDebounced(typed, 250);
  const fresh = typed !== "" && typed !== picked?.name;
  const asking = fresh && query.length >= MIN_LETTERS && query !== picked?.name;
  const search = useQuery({
    queryKey: ["places", query],
    queryFn: ({ signal }) => searchPlaces(query, near(), signal),
    enabled: asking,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    gcTime: 60_000,
  });
  const answer = (groups: ChoiceGroup[], status: SearchStatus | null) => ({
    groups,
    status,
    query,
    busy: asking && search.isFetching,
    retry: () => void search.refetch(),
  });
  if (!fresh) return answer(startGroups(recent, earlier), null);
  if (typed.length < MIN_LETTERS) return answer([], "short");
  if (search.isError && !search.isFetching) return answer([], "failed");
  const places = asking ? (search.data ?? []) : [];
  if (places.length > 0) {
    const items = places.map((place): Choice => ({ kind: "place", place }));
    return answer([{ value: "places", items }], null);
  }
  const waiting = !asking || search.isFetching || query !== typed;
  return answer([], waiting ? "searching" : "none");
}
