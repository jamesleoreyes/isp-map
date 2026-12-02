"use client";

import {
  ComboboxCollection,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxList,
  ComboboxPopup,
  ComboboxPrimitive,
  ComboboxStatus,
} from "@isp-map/ui/components/combobox";
import {
  HistoryIcon,
  LocateFixedIcon,
  MapIcon,
  MapPinIcon,
  SignpostIcon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { PlaceKind } from "../_lib/geocode";
import { typedParts } from "../_lib/place-text";
import type { Choice, ChoiceGroup } from "../_lib/use-place-search";

// COSS's combobox item, with what the choice is where COSS puts a check: a
// search picks a place rather than holding a value, so it has none to show.
const ITEM =
  "grid min-h-8 cursor-default grid-cols-[1rem_minmax(0,1fr)] items-center gap-2.5 rounded-sm py-1.5 ps-2 pe-4 text-base outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground sm:min-h-7 sm:text-sm [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";

const KIND_ICONS: Record<PlaceKind, typeof MapPinIcon> = {
  address: MapPinIcon,
  street: SignpostIcon,
  area: MapIcon,
};

/** A place's first line, with what was typed of it in bold. */
function PlaceName({ name, query }: { name: string; query: string }) {
  return (
    <span className="truncate">
      {typedParts(name, query).map((part) => (
        <span
          key={part.at}
          className={part.typed ? "font-semibold" : undefined}
        >
          {part.text}
        </span>
      ))}
    </span>
  );
}

/** A choice with nothing but an icon and a line: finding where you are, a search kept from before, or forgetting those. */
function LineBody({ choice }: { choice: Exclude<Choice, { kind: "place" }> }) {
  if (choice.kind === "locate") {
    return (
      <>
        <LocateFixedIcon aria-hidden="true" className="text-info" />
        <span>Use my location</span>
      </>
    );
  }
  if (choice.kind === "search") {
    return (
      <>
        <HistoryIcon aria-hidden="true" className="text-muted-foreground" />
        <span className="truncate">{choice.query}</span>
      </>
    );
  }
  return (
    <>
      <XIcon aria-hidden="true" className="text-muted-foreground" />
      <span className="text-muted-foreground">Forget these searches</span>
    </>
  );
}

/**
 * A choice: finding where you are, by its accent; a search from before, by
 * a clock; or a place, by what kind of place it is, its first line over
 * the rest.
 */
function ChoiceBody({ choice, query }: { choice: Choice; query: string }) {
  if (choice.kind !== "place") return <LineBody choice={choice} />;
  const { place, recent } = choice;
  const Icon = KIND_ICONS[place.kind];
  return (
    <>
      <Icon aria-hidden="true" className="text-muted-foreground" />
      <span className="flex min-w-0 flex-col">
        <PlaceName name={place.name} query={recent ? "" : query} />
        {place.detail && (
          <span className="truncate text-muted-foreground text-xs">
            {place.detail}
          </span>
        )}
      </span>
    </>
  );
}

function keyOf(choice: Choice): string {
  if (choice.kind === "place") {
    return `${choice.recent ? "recent" : "match"}-${choice.place.id}`;
  }
  return choice.kind === "search" ? `search-${choice.query}` : choice.kind;
}

/** The search's choices, in their groups, under a word on how it's going. */
export function SearchChoices({
  status,
  busy,
  query,
}: {
  status: ReactNode;
  busy: boolean;
  /** What was typed, to mark in each match. */
  query: string;
}) {
  return (
    <ComboboxPopup aria-busy={busy || undefined}>
      {status && (
        <ComboboxStatus className="text-muted-foreground">
          {status}
        </ComboboxStatus>
      )}
      <ComboboxList>
        {(group: ChoiceGroup) => (
          <ComboboxGroup key={group.value} items={group.items}>
            {group.label && (
              <ComboboxGroupLabel>{group.label}</ComboboxGroupLabel>
            )}
            <ComboboxCollection>
              {(choice: Choice) => (
                <ComboboxPrimitive.Item
                  key={keyOf(choice)}
                  value={choice}
                  className={ITEM}
                >
                  <ChoiceBody choice={choice} query={query} />
                </ComboboxPrimitive.Item>
              )}
            </ComboboxCollection>
          </ComboboxGroup>
        )}
      </ComboboxList>
    </ComboboxPopup>
  );
}
