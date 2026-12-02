"use client";

import {
  DOWN_THRESHOLDS,
  type Filter,
  PRICE_LIMITS,
  tierLabel,
  UP_THRESHOLDS,
} from "@isp-map/core";
import { Label } from "@isp-map/ui/components/label";
import { Separator } from "@isp-map/ui/components/separator";
import { Switch } from "@isp-map/ui/components/switch";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import { useId } from "react";
import type { ColorBy } from "../_lib/map-colors";
import { useMaxPrice } from "../_lib/use-max-price";
import { Field, Section } from "./filter-layout";
import {
  COLOR_BY_NOTE,
  CONNECTION_NOTE,
  LATENCY_NOTE,
  SPEED_NOTE,
} from "./filter-notes";
import { FilterPresets } from "./filter-presets";
import { InfoTip } from "./info-tip";
import { IspPicker } from "./isp-picker";
import { type Segment, Segmented } from "./segmented";
import { TechChips } from "./tech-chips";

/** A speed's options: each tier from the first, by its name ("Any", "1 Gig"). */
function tiers(thresholds: readonly number[], from: number[]): Segment[] {
  return from.map((tier) => ({
    value: String(tier),
    label: tierLabel(thresholds, tier),
  }));
}

const DOWN = tiers(DOWN_THRESHOLDS, [1, 2, 3, 4, 5, 6]);
const UP = tiers(UP_THRESHOLDS, [0, 2, 3, 4, 5]);
const PRICES: Segment[] = [
  { value: "any", label: "Any" },
  ...PRICE_LIMITS.map((price) => ({
    value: String(price),
    label: `$${price}`,
  })),
];
const COLOR_BY: Segment<ColorBy>[] = [
  { value: "share", label: "Share of homes" },
  { value: "best", label: "Best speed" },
];

type Set = (changes: Partial<Filter>) => void;

/** The slowest download and upload that count. */
function SpeedSection({ filter, set }: { filter: Filter; set: Set }) {
  return (
    <Section title="Speed" aside="Mbps" info={SPEED_NOTE}>
      {() => (
        <>
          <Field label="Download">
            {(id) => (
              <Segmented
                labelledBy={id}
                options={DOWN}
                value={String(filter.down)}
                onChange={(down) => set({ down: Number(down) })}
              />
            )}
          </Field>
          <Field label="Upload">
            {(id) => (
              <Segmented
                labelledBy={id}
                options={UP}
                value={String(Math.max(0, filter.up))}
                onChange={(up) => set({ up: Number(up) })}
              />
            )}
          </Field>
        </>
      )}
    </Section>
  );
}

/** A switch with what it does spelled out under its name. */
function LowLatency({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  const hintId = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1">
          <Label htmlFor={id} className="font-normal text-sm/5">
            Low latency only
          </Label>
          <InfoTip label="latency">{LATENCY_NOTE}</InfoTip>
        </span>
        <span id={hintId} className="text-muted-foreground text-xs">
          Leaves out service reported as high latency
        </span>
      </div>
      <Switch
        id={id}
        aria-describedby={hintId}
        className="data-checked:bg-info"
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  );
}

/** What a home's service comes over, and whether it must be low latency. */
function ConnectionSection({ filter, set }: { filter: Filter; set: Set }) {
  return (
    <Section title="Connection type" info={CONNECTION_NOTE}>
      {(titleId) => (
        <>
          <TechChips
            labelledBy={titleId}
            value={filter.tech}
            onChange={(tech) => set({ tech })}
          />
          <LowLatency
            checked={filter.lowLatency}
            onChange={(lowLatency) => set({ lowLatency })}
          />
        </>
      )}
    </Section>
  );
}

type Limit = (typeof PRICE_LIMITS)[number];

/**
 * Who provides it, and the most it may cost a month. The price narrows the
 * picker and sorts the panels' providers, never the map, since a price
 * isn't tied to a place.
 */
function ProviderSection({
  filter,
  set,
  isps,
  area,
}: {
  filter: Filter;
  set: Set;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
}) {
  const [limit, setLimit] = useMaxPrice();
  return (
    <Section title="Provider">
      {(titleId) => (
        <>
          <IspPicker
            labelId={titleId}
            filter={filter}
            isps={isps}
            area={area}
            value={filter.isps}
            onChange={(isps) => set({ isps })}
          />
          <Field label="Max price">
            {(id) => (
              <Segmented
                labelledBy={id}
                options={PRICES}
                value={limit === null ? "any" : String(limit)}
                onChange={(next) =>
                  void setLimit(next === "any" ? null : (Number(next) as Limit))
                }
              />
            )}
          </Field>
        </>
      )}
    </Section>
  );
}

/**
 * The map's filters, then what its colors stand for, set apart since it
 * changes how the map reads rather than what counts. The page's address
 * keeps both.
 */
export function FilterBar({
  filter,
  onChange,
  isps,
  area,
  colorBy,
  onColorBy,
}: {
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  /** The ground ISPs in the map's view, for the picker's "In this area". */
  area: AreaIspsAnswer;
  colorBy: ColorBy;
  onColorBy: (next: ColorBy) => void;
}) {
  const set: Set = (changes) => onChange({ ...filter, ...changes });
  return (
    <div className="flex flex-col gap-4">
      <FilterPresets filter={filter} onChange={onChange} />
      <SpeedSection filter={filter} set={set} />
      <ConnectionSection filter={filter} set={set} />
      <ProviderSection filter={filter} set={set} isps={isps} area={area} />
      <Separator />
      <Field label="Color by" info={COLOR_BY_NOTE}>
        {(id) => (
          <Segmented
            labelledBy={id}
            options={COLOR_BY}
            value={colorBy}
            onChange={onColorBy}
          />
        )}
      </Field>
    </div>
  );
}
