"use client";

import {
  DOWN_THRESHOLDS,
  type Filter,
  PRICE_LIMITS,
  TECH_CHOICE_LABELS,
  TECH_CHOICES,
  type TechChoice,
  tierLabel,
  UP_THRESHOLDS,
} from "@isp-map/core";
import { Label } from "@isp-map/ui/components/label";
import { Switch } from "@isp-map/ui/components/switch";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
import { type ReactNode, useId } from "react";
import type { ColorBy } from "../_lib/map-colors";
import { useMaxPrice } from "../_lib/use-max-price";
import { IspPicker } from "./isp-picker";

const DOWN_TIERS = [1, 2, 3, 4, 5, 6];
const UP_TIERS = [0, 2, 3, 4, 5];
const COLOR_BY: { value: ColorBy; label: string }[] = [
  { value: "share", label: "Share of homes" },
  { value: "best", label: "Best speed" },
];
// COSS's toggles grow to 16px text on phones, where the Technology row then
// runs past a 375px screen; its small text fits on one line. A chosen item
// is filled, so the filter reads at a glance, and hovering it keeps the fill.
const ITEM_TEXT =
  "text-sm data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary/90 dark:data-pressed:bg-primary dark:data-pressed:hover:bg-primary/90";

/** A labelled row of the filter bar; the label names the group for screen readers. */
function Row({
  label,
  children,
}: {
  label: string;
  children: (labelId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div id={id} className="font-medium text-muted-foreground text-xs">
        {label}
      </div>
      {children(id)}
    </div>
  );
}

function SpeedGroup({
  labelId,
  tiers,
  thresholds,
  value,
  onChange,
}: {
  labelId: string;
  tiers: number[];
  thresholds: readonly number[];
  value: number;
  onChange: (tier: number) => void;
}) {
  return (
    <ToggleGroup
      aria-labelledby={labelId}
      size="sm"
      variant="outline"
      value={[String(value)]}
      onValueChange={(next) => next[0] && onChange(Number(next[0]))}
    >
      {tiers.map((tier) => (
        <ToggleGroupItem key={tier} value={String(tier)} className={ITEM_TEXT}>
          {tierLabel(thresholds, tier)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** At least one technology always stays chosen. */
function TechGroup({
  labelId,
  value,
  onChange,
}: {
  labelId: string;
  value: TechChoice[];
  onChange: (tech: TechChoice[]) => void;
}) {
  return (
    <ToggleGroup
      aria-labelledby={labelId}
      multiple
      size="sm"
      variant="outline"
      value={value}
      onValueChange={(next) =>
        next.length > 0 && onChange(next as TechChoice[])
      }
    >
      {TECH_CHOICES.map((choice) => (
        <ToggleGroupItem key={choice} value={choice} className={ITEM_TEXT}>
          {TECH_CHOICE_LABELS[choice]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** What the map's colors stand for: the share of homes that get the filter, or the best download there. */
function ColorByGroup({
  labelId,
  value,
  onChange,
}: {
  labelId: string;
  value: ColorBy;
  onChange: (next: ColorBy) => void;
}) {
  return (
    <ToggleGroup
      aria-labelledby={labelId}
      size="sm"
      variant="outline"
      value={[value]}
      onValueChange={(next) => next[0] && onChange(next[0] as ColorBy)}
    >
      {COLOR_BY.map((choice) => (
        <ToggleGroupItem
          key={choice.value}
          value={choice.value}
          className={ITEM_TEXT}
        >
          {choice.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** The slowest download and upload that count. */
function SpeedRows({
  filter,
  set,
}: {
  filter: Filter;
  set: (changes: Partial<Filter>) => void;
}) {
  return (
    <>
      <Row label="Download, Mbps">
        {(id) => (
          <SpeedGroup
            labelId={id}
            tiers={DOWN_TIERS}
            thresholds={DOWN_THRESHOLDS}
            value={filter.down}
            onChange={(down) => set({ down })}
          />
        )}
      </Row>
      <Row label="Upload, Mbps">
        {(id) => (
          <SpeedGroup
            labelId={id}
            tiers={UP_TIERS}
            thresholds={UP_THRESHOLDS}
            value={Math.max(0, filter.up)}
            onChange={(up) => set({ up })}
          />
        )}
      </Row>
    </>
  );
}

type Limit = (typeof PRICE_LIMITS)[number];

/**
 * The most a month a provider may cost. It narrows the picker and sorts
 * the panels' providers, never the map, since a price isn't tied to a place.
 */
function PriceRow() {
  const [limit, setLimit] = useMaxPrice();
  return (
    <Row label="Price, up to">
      {(id) => (
        <ToggleGroup
          aria-labelledby={id}
          size="sm"
          variant="outline"
          value={[limit === null ? "any" : String(limit)]}
          onValueChange={(next) => {
            if (!next[0]) return;
            void setLimit(
              next[0] === "any" ? null : (Number(next[0]) as Limit),
            );
          }}
        >
          <ToggleGroupItem value="any" className={ITEM_TEXT}>
            Any
          </ToggleGroupItem>
          {PRICE_LIMITS.map((price) => (
            <ToggleGroupItem
              key={price}
              value={String(price)}
              className={ITEM_TEXT}
            >
              ${price}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </Row>
  );
}

/** The map's filters, and what its colors stand for. The page's address keeps both. */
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
  const set = (changes: Partial<Filter>) => onChange({ ...filter, ...changes });
  const lowLatencyId = useId();
  return (
    <div className="flex flex-col gap-3">
      <Row label="Technology">
        {(id) => (
          <TechGroup
            labelId={id}
            value={filter.tech}
            onChange={(tech) => set({ tech })}
          />
        )}
      </Row>
      <SpeedRows filter={filter} set={set} />
      <Row label="Provider">
        {(id) => (
          <IspPicker
            labelId={id}
            filter={filter}
            isps={isps}
            area={area}
            value={filter.isps}
            onChange={(isps) => set({ isps })}
          />
        )}
      </Row>
      <PriceRow />
      <div className="flex items-center gap-2">
        <Switch
          id={lowLatencyId}
          checked={filter.lowLatency}
          onCheckedChange={(checked) => set({ lowLatency: checked })}
        />
        <Label htmlFor={lowLatencyId}>Low latency only</Label>
      </div>
      <Row label="Color the map by">
        {(id) => (
          <ColorByGroup labelId={id} value={colorBy} onChange={onColorBy} />
        )}
      </Row>
    </div>
  );
}
