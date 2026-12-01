"use client";

import { type Filter, MAX_FILTER_ISPS } from "@isp-map/core";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxClear,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxSeparator,
  ComboboxValue,
} from "@isp-map/ui/components/combobox";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import { XIcon } from "lucide-react";
import { Fragment, useMemo } from "react";
import { type IspGroup, type IspItem, pickerGroups } from "../_lib/isp-groups";
import { pricedGroups } from "../_lib/isp-prices";
import { useMaxPrice } from "../_lib/use-max-price";
import { usePrices } from "../_lib/use-prices";
import { ProviderMark } from "./provider-mark";

function IspRow({ item }: { item: IspItem }) {
  return (
    <ComboboxItem value={item} disabled={item.satellite}>
      <span className="flex min-w-0 items-center gap-2">
        <ProviderMark isp={item} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{item.name}</span>
          {item.detail && (
            <span className="truncate text-muted-foreground text-xs">
              {item.detail}
            </span>
          )}
        </span>
      </span>
    </ComboboxItem>
  );
}

/** The picked providers as chips, then the field that searches for more. */
function PickedChips({ labelId }: { labelId: string }) {
  return (
    <ComboboxChips>
      <ComboboxValue>
        {(picked: IspItem[]) => (
          <>
            {picked.map((item) => (
              <ComboboxChip
                key={item.slug}
                aria-label={item.name}
                removeProps={{ "aria-label": `Remove ${item.name}` }}
              >
                <ProviderMark isp={item} className="-ms-1 me-1.5 size-4" />
                {item.name}
              </ComboboxChip>
            ))}
            <ComboboxChipsInput
              aria-labelledby={labelId}
              placeholder={picked.length > 0 ? "Add another" : "Any provider"}
              size="sm"
            />
          </>
        )}
      </ComboboxValue>
      {/* Shown once a provider is picked: back to any provider in one click. */}
      <ComboboxClear
        aria-label="Clear providers"
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center self-center rounded-md text-muted-foreground outline-none transition-[color,scale] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96]"
      >
        <XIcon aria-hidden="true" className="size-4" />
      </ComboboxClear>
    </ComboboxChips>
  );
}

/**
 * Providers picked as chips, searched by name, as many as a filter names;
 * none picked is any provider. Who serves the map's view comes first.
 * Satellite providers are listed but can't be picked, since they report
 * nearly everywhere and have no layer of their own.
 */
export function IspPicker({
  labelId,
  filter,
  isps,
  area,
  value,
  onChange,
}: {
  labelId: string;
  filter: Filter;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  value: readonly string[];
  onChange: (slugs: string[]) => void;
}) {
  const prices = usePrices();
  const [limit] = useMaxPrice();
  const every = useMemo(() => pickerGroups(isps, area), [isps, area]);
  // The price limit narrows what can be added, never what's picked.
  const groups = useMemo(
    () => pricedGroups(every, prices, filter, limit),
    [every, prices, filter, limit],
  );
  const picked = useMemo(() => {
    const items = every.flatMap((group) => group.items);
    const bySlug = new Map(items.map((item) => [item.slug, item]));
    return value.flatMap((slug) => bySlug.get(slug) ?? []);
  }, [every, value]);
  return (
    <Combobox
      multiple
      // While searching, the first match is highlighted, so Enter picks it.
      autoHighlight
      items={groups}
      value={picked}
      onValueChange={(next: IspItem[]) =>
        onChange(next.slice(0, MAX_FILTER_ISPS).map((item) => item.slug))
      }
      itemToStringLabel={(item: IspItem) => item.name}
      isItemEqualToValue={(a: IspItem, b: IspItem) => a.slug === b.slug}
    >
      <PickedChips labelId={labelId} />
      <ComboboxPopup>
        <ComboboxEmpty>No provider by that name.</ComboboxEmpty>
        <ComboboxList>
          {(group: IspGroup, index: number) => (
            <Fragment key={group.value}>
              <ComboboxGroup items={group.items}>
                {group.label && (
                  <ComboboxGroupLabel>{group.label}</ComboboxGroupLabel>
                )}
                <ComboboxCollection>
                  {(item: IspItem) => <IspRow key={item.slug} item={item} />}
                </ComboboxCollection>
              </ComboboxGroup>
              {index < groups.length - 1 && <ComboboxSeparator />}
            </Fragment>
          )}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}
