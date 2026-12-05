"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { useState } from "react";
import { tileUrl } from "../_lib/api";
import { areaTitle, cellDetail } from "../_lib/area-names";
import { filterSummary, ispsPhrase, panelPhrase } from "../_lib/describe";
import { shortPercent } from "../_lib/offers";
import { isPreset, PRESETS } from "../_lib/presets";
import { useCellNames, useCellSatellite } from "../_lib/use-cell-satellite";
import { useSatelliteOpen } from "../_lib/use-remembered-open";
import type { TileCounts } from "../_lib/use-selection";
import { MeterKey } from "./coverage-meter";
import { EaseHeight } from "./ease-height";
import { CELL_NOTE } from "./filter-notes";
import { Fresh } from "./fresh";
import { InfoTip } from "./info-tip";
import { useComparedPanel } from "./letter";
import { FinePrint, PanelShell, Section } from "./panel-parts";
import { CellIspList, SatelliteList } from "./provider-lists";
import { ProviderSkeleton } from "./provider-skeleton";
import { SortToggle } from "./sort-toggle";

/** The share of the hexagon's homes the filters reach: what the map's color here stands for. */
export function Headline({
  cell,
  filter,
  ispNames,
}: {
  cell: Pick<TileCounts, "homes" | "matched">;
  filter: Filter;
  ispNames: readonly string[];
}) {
  const share = shortPercent(cell.matched, cell.homes);
  return (
    <p className="flex items-baseline gap-2">
      <Fresh value={share} className="font-semibold text-2xl tracking-tight">
        {share}
      </Fresh>
      <span className="text-muted-foreground text-sm">
        of these homes {panelPhrase(filter, ispNames)}
        <span className="ms-1 inline-block align-middle">
          <InfoTip label="this share">{CELL_NOTE}</InfoTip>
        </span>
      </span>
    </p>
  );
}

/** Use the selected filter's name while its own counts are on their way. */
export function CoverageHeadline({
  tile,
  vintage,
  filter,
  ispNames,
  answer,
  failed = false,
}: {
  tile?: TileCounts;
  vintage: string;
  filter: Filter;
  ispNames: readonly string[];
  answer?: CellAnswer;
  failed?: boolean;
}) {
  const counts =
    answer?.cell ??
    (tile?.tiles === tileUrl(vintage, filter) ? tile : undefined);
  if (counts)
    return <Headline cell={counts} filter={filter} ispNames={ispNames} />;
  if (failed) return null;
  const preset = PRESETS.find((p) => isPreset(filter, p));
  const service = preset ? preset.label.toLowerCase() : filterSummary(filter);
  const providers = ispsPhrase(ispNames);
  return (
    <p role="status" className="text-muted-foreground text-sm">
      Loading {service} coverage{providers && ` from ${providers}`}…
    </p>
  );
}

type Satellite = ReturnType<typeof useCellSatellite>;

/**
 * The state's satellite offers, open until someone closes them. The section
 * is there from the start, holding rows in their place while the offers
 * load, and eases to the offers' own height as they fade in.
 */
function SatelliteSection({
  satellite: { offers, loading },
  ...list
}: {
  satellite: Satellite;
  filter: Filter;
  byPrice: boolean;
  order?: (ispId: number) => number;
}) {
  const [open, setOpen] = useSatelliteOpen();
  if (!loading && !offers?.length) return null;
  return (
    <Section
      title="Satellite"
      count={offers?.length ?? null}
      open={open}
      onOpenChange={setOpen}
    >
      <EaseHeight swap={offers}>
        {offers ? (
          <div className="transition-opacity duration-200 ease-out starting:opacity-0">
            <SatelliteList offers={offers} {...list} />
          </div>
        ) : (
          <ProviderSkeleton label="Loading satellite offers" />
        )}
      </EaseHeight>
    </Section>
  );
}

/**
 * The key to the bars, where there are bars, and with more than one
 * provider, the toggle that sorts them: a hexagon's own, or, once for
 * them all, the places compared.
 */
export function SortLine({
  count,
  bars,
  byPrice,
  onChange,
}: {
  count: number;
  bars: boolean;
  byPrice: boolean;
  onChange: (byPrice: boolean) => void;
}) {
  const key = bars ? <MeterKey /> : null;
  if (count <= 1) return key;
  return (
    <SortToggle
      first="Fastest"
      byPrice={byPrice}
      onChange={onChange}
      lead={key}
    />
  );
}

function CellDetails({
  answer,
  satellite,
  filter,
}: {
  answer: CellAnswer;
  satellite: Satellite;
  filter: Filter;
}) {
  const { cell, isps } = answer;
  // Compared, it keeps to the comparison's order, whose key and toggle are the comparison's.
  const shared = useComparedPanel()?.order;
  const [byPrice, setByPrice] = useState(false);
  const lists = {
    filter,
    byPrice: shared?.byPrice ?? byPrice,
    order: shared?.rank,
  };
  // Offers still on their way count as some, so the toggle doesn't pop in after.
  const satellites = satellite.offers?.length ?? (satellite.loading ? 1 : 0);
  return (
    <>
      {!shared && (
        <SortLine
          count={isps.length + satellites}
          bars={isps.length > 0}
          byPrice={byPrice}
          onChange={setByPrice}
        />
      )}
      {isps.length > 0 ? (
        <CellIspList isps={isps} of={cell.homes} {...lists} />
      ) : (
        <p className="text-muted-foreground text-sm">
          No ground provider reports service here.
        </p>
      )}
      <SatelliteSection satellite={satellite} {...lists} />
    </>
  );
}

/**
 * A hexagon someone clicked: its homes, every ground provider in it, and
 * its state's satellite offers, under a title that says it's an area and
 * where, from the names Mapbox gives around its middle.
 */
export function CellPanel({
  vintage,
  answer,
  tile,
  failed,
  filter,
  ispNames,
  asOf,
  onClose,
}: {
  vintage: string;
  answer: CellAnswer | undefined;
  tile?: TileCounts;
  failed: boolean;
  filter: Filter;
  ispNames: readonly string[];
  asOf?: string;
  onClose: () => void;
}) {
  const satellite = useCellSatellite(vintage, answer?.cell);
  const names = useCellNames(answer?.cell);
  return (
    <PanelShell
      title={answer ? areaTitle(names, answer.cell.resolution) : "This area"}
      detail={answer ? cellDetail(answer.cell, names) : undefined}
      busy={!answer && !failed}
      onClose={onClose}
    >
      <CoverageHeadline
        {...{ tile, vintage, filter, ispNames, answer, failed }}
      />
      <EaseHeight swap={answer ?? failed}>
        {answer ? (
          <div className="flex flex-col gap-3">
            <CellDetails
              answer={answer}
              satellite={satellite}
              filter={filter}
            />
          </div>
        ) : failed ? (
          <p className="text-sm">
            This area's providers couldn't be loaded right now.
          </p>
        ) : (
          <ProviderSkeleton label="Loading providers for this area" />
        )}
      </EaseHeight>
      <FinePrint asOf={asOf} />
    </PanelShell>
  );
}
