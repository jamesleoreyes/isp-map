"use client";

import { Button } from "@isp-map/ui/components/button";
import { Combobox, ComboboxInput } from "@isp-map/ui/components/combobox";
import { Kbd } from "@isp-map/ui/components/kbd";
import { Spinner } from "@isp-map/ui/components/spinner";
import { SearchIcon } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Suggestion } from "../_lib/geocode";
import { remember } from "../_lib/recent-places";
import { ownAfter, useSearchHistory } from "../_lib/search-history";
import { OPEN_SEARCH, SEARCH_ID } from "../_lib/use-page-keys";
import {
  type Choice,
  MIN_LETTERS,
  type SearchStatus,
  usePlaceSearch,
} from "../_lib/use-place-search";
import { PlaceSuffix } from "./place-suffix";
import { SearchChoices } from "./search-choices";

/** What the search says while it has no places to offer, and the way on. */
function statusText(status: SearchStatus | null, retry: () => void) {
  const words: Record<SearchStatus, ReactNode> = {
    short: `Type ${MIN_LETTERS} or more letters.`,
    searching: (
      <span className="flex items-center justify-between gap-2">
        Searching
        <Spinner className="size-4" />
      </span>
    ),
    failed: (
      <span className="flex items-center justify-between gap-2">
        Search isn&apos;t working right now.
        <Button size="xs" variant="outline" onClick={retry}>
          Try again
        </Button>
      </span>
    ),
    none: "No places match. Check the spelling, or try a ZIP code.",
  };
  return status ? words[status] : null;
}

/**
 * The place last found, kept apart from the box's value, which editing the
 * text can empty, so the × still knows which place it's clearing. Each
 * place found goes to the top of those picked this visit.
 */
function useFound(
  onPick: (place: Suggestion) => void,
  onClear?: (found: Suggestion | null) => void,
) {
  const found = useRef<Suggestion | null>(null);
  const [recent, setRecent] = useState<Suggestion[]>([]);
  return {
    recent,
    pick(place: Suggestion) {
      found.current = place;
      setRecent((places) => remember(places, place));
      onPick(place);
    },
    clear() {
      onClear?.(found.current);
      found.current = null;
    },
  };
}

/**
 * Takes the cursor and opens the list when the page asks (openSearch), as
 * a click on the box does. Its list then shows where the cursor went,
 * from a key or a button elsewhere. A Tab into it, or the window coming
 * back, leaves the list closed.
 */
function useOpenOnRequest(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const input = document.getElementById(SEARCH_ID);
    if (!input) return;
    const onOpen = () => {
      input.focus();
      setOpen(true);
    };
    input.addEventListener(OPEN_SEARCH, onOpen);
    return () => input.removeEventListener(OPEN_SEARCH, onOpen);
  }, [setOpen]);
}

const idOf = (choice: Choice) =>
  choice.kind === "place" ? choice.place.id : choice.kind;

/**
 * What the box reads once a choice is made: a place by its first line, a
 * search from before as it was typed, and anything else leaves it be.
 */
function labelOf(choice: Choice, text: string): string {
  if (choice.kind === "place") return choice.place.name;
  return choice.kind === "search" ? choice.query : text;
}

type Props = {
  /** Where the map is, so nearby places come first. */
  near: () => { lng: number; lat: number } | null;
  onPick: (place: Suggestion) => void;
  onClear?: (found: Suggestion | null) => void;
  /** Finds where the visitor is, as the map's own button does. */
  onLocate: () => void;
};

/**
 * The box's state: what's typed, the place picked, whether its list is
 * open, and what each choice does. A place picked from a search keeps what
 * was typed for it in this browser, if the visitor typed it rather than
 * edited a place's name. A search from before is typed in again, and its
 * list stays open to show what it finds.
 */
function useSearchBox({ near, onPick, onClear, onLocate }: Props) {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const [open, setOpen] = useState(false);
  useOpenOnRequest(setOpen);
  const keepOpen = useRef(false);
  // Whether the box holds the visitor's own words, all the history keeps.
  const own = useRef(true);
  const found = useFound(onPick, onClear);
  const history = useSearchHistory();
  const search = usePlaceSearch({
    text,
    picked,
    recent: found.recent,
    earlier: history.earlier,
    near,
  });
  const type = (after: string, { reason }: { reason: string }) => {
    const typed = reason === "input-change";
    const change = { before: text, after, typed, picked: picked?.name ?? null };
    own.current = ownAfter(own.current, change);
    setText(after);
  };
  const choose = (choice: Choice | null) => {
    if (choice?.kind === "locate") return onLocate();
    if (choice?.kind === "forget") return history.clear();
    if (choice?.kind === "search") {
      keepOpen.current = true;
      own.current = true;
      return setText(choice.query);
    }
    // What was typed, not the search it settled into a moment later, nor
    // a place's name edited. The box reads the place's name next.
    if (choice && !choice.recent && own.current) history.keep(text);
    own.current = !choice;
    setPicked(choice?.place ?? null);
    if (choice) found.pick(choice.place);
  };
  const onOpenChange = (next: boolean) => {
    if (!next && keepOpen.current) keepOpen.current = false;
    else setOpen(next);
  };
  return { text, type, picked, open, onOpenChange, search, choose, found };
}

/**
 * What sits over the box: the key that puts the cursor in it while it's
 * empty, and once a place is picked, the rest of its name after the first
 * line, muted.
 */
function BoxHints({
  box,
  text,
  picked,
  suffixId,
}: {
  box: RefObject<HTMLDivElement | null>;
  text: string;
  picked: Suggestion | null;
  suffixId: string;
}) {
  return (
    <>
      {text === "" && (
        <Kbd
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 transition-opacity duration-150 pointer-coarse:hidden in-[:has(input:focus)]:opacity-0"
        >
          /
        </Kbd>
      )}
      {picked && (
        <PlaceSuffix
          id={suffixId}
          box={box}
          name={picked.name}
          detail={picked.detail}
        />
      )}
    </>
  );
}

/**
 * The search box. What someone types goes to Mapbox for suggestions; a
 * picked address is looked up, and a wider place is shown on the map. A
 * picked place shows by its first line, with the rest muted after it.
 * Empty, the box offers to find where you are, the places picked this
 * visit, and what was searched before. Its × clears it, and says which
 * place it had found.
 */
export function AddressSearch(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const suffixId = useId();
  const state = useSearchBox(props);
  const { text, picked, search } = state;
  const value = useMemo<Choice | null>(
    () => (picked ? { kind: "place", place: picked } : null),
    [picked],
  );
  const shown = picked && text === picked.name && picked.detail ? picked : null;
  return (
    <div ref={box} className="relative">
      <Combobox
        // Once something is typed, the first place found is highlighted, so
        // Enter picks it. Opened empty, nothing is: Enter alone never asks
        // where the visitor is.
        autoHighlight
        items={search.groups}
        filter={null}
        value={value}
        onValueChange={state.choose}
        open={state.open}
        onOpenChange={state.onOpenChange}
        inputValue={text}
        onInputValueChange={state.type}
        itemToStringLabel={(choice: Choice) => labelOf(choice, text)}
        isItemEqualToValue={(a: Choice, b: Choice) => idOf(a) === idOf(b)}
      >
        <ComboboxInput
          id={SEARCH_ID}
          aria-label="Search for an address, a city or a ZIP code"
          aria-describedby={shown ? suffixId : undefined}
          placeholder="Search an address, city or ZIP"
          size="lg"
          startAddon={<SearchIcon aria-hidden="true" />}
          showTrigger={false}
          showClear
          clearProps={{
            "aria-label": "Clear search",
            onClick: state.found.clear,
          }}
        />
        <SearchChoices
          status={statusText(search.status, search.retry)}
          busy={search.busy}
          query={search.query}
        />
      </Combobox>
      <BoxHints box={box} text={text} picked={shown} suffixId={suffixId} />
    </div>
  );
}
