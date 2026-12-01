"use client";

import {
  Combobox,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxSeparator,
} from "@isp-map/ui/components/combobox";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import { Fragment, useMemo, useState } from "react";
import {
  ANY_ISP,
  type IspGroup,
  type IspItem,
  pickerGroups,
} from "../_lib/isp-groups";

function IspRow({ item }: { item: IspItem }) {
  return (
    <ComboboxItem value={item} disabled={item.satellite}>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{item.name}</span>
        {item.detail && (
          <span className="truncate text-muted-foreground text-xs">
            {item.detail}
          </span>
        )}
      </span>
    </ComboboxItem>
  );
}

/**
 * One provider at a time, or any, searched by name. Who serves the map's
 * view comes first; satellite providers are listed but can't be picked,
 * since they report nearly everywhere and have no layer of their own.
 */
export function IspPicker({
  labelId,
  isps,
  area,
  value,
  onChange,
}: {
  labelId: string;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  value: string | null;
  onChange: (slug: string | null) => void;
}) {
  const groups = useMemo(() => pickerGroups(isps, area), [isps, area]);
  const picked = useMemo(
    () =>
      groups.flatMap((group) => group.items).find((i) => i.slug === value) ??
      ANY_ISP,
    [groups, value],
  );
  // Open, the field is for searching, so it starts empty; closed, it names the pick.
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  return (
    <Combobox
      items={groups}
      value={picked}
      onValueChange={(item: IspItem | null) => onChange(item?.slug ?? null)}
      open={open}
      onOpenChange={(next: boolean) => {
        setOpen(next);
        setQuery("");
      }}
      inputValue={open ? query : picked.name}
      onInputValueChange={(next: string) => {
        if (open) setQuery(next);
      }}
      itemToStringLabel={(item: IspItem) => item.name}
      isItemEqualToValue={(a: IspItem, b: IspItem) => a.slug === b.slug}
    >
      <ComboboxInput
        aria-labelledby={labelId}
        placeholder="Search providers"
        size="sm"
      />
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
                  {(item: IspItem) => (
                    <IspRow key={item.slug ?? "any"} item={item} />
                  )}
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
