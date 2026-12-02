import { GROUP_LABELS, type Group } from "@isp-map/core";
import type { CellIsp } from "@isp-map/validation";
import type { Coverage, Unreported } from "../_lib/coverage";
import { fastestOf, homesWord, shortPercent, tierSpeed } from "../_lib/offers";
import { CoverageMeter } from "./coverage-meter";

/*
 * The lines under a provider's name, one for each kind of service it
 * offers, all on one grid so they line up down a panel: what the service
 * runs over, its speed, then a bar and the bar's share, or a note in their
 * place. Where a panel is too narrow for a bar worth reading, such as one
 * of three places compared side by side, the share stands alone.
 */
const METER_LINE =
  "grid grid-cols-[5.25rem_5.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-2 @max-[16.75rem]:grid-cols-[5.25rem_minmax(0,1fr)_2.5rem]";
const BAR_ROOM = "contents @max-[16.75rem]:hidden";
const NOTE_LINE =
  "grid grid-cols-[5.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2";

// Satellite lines sit under "Satellite", which says the rest of the name.
const SHORT: Partial<Record<Group, string>> = {
  leoSatellite: "Low orbit",
  geoSatellite: "Geostationary",
};

function Over({
  group,
  lowLatency,
}: {
  group: Group | null;
  lowLatency: boolean;
}) {
  return (
    <span className="text-muted-foreground">
      {group ? (SHORT[group] ?? GROUP_LABELS[group]) : "Other"}
      {!lowLatency && (
        <span className="block text-[0.6875rem] leading-snug">
          High latency
        </span>
      )}
    </span>
  );
}

type TierOffer = CellIsp["offers"][number];

/** What a bar shows, in words: how many of the provider's homes match the filters, how many don't, and any it can't tell. */
function splitWords({ match, miss, open }: Coverage): string {
  const words = [
    `${homesWord(match)} match your filters`,
    `${homesWord(miss)} don't`,
  ];
  if (open > 0) words.push(`${homesWord(open)} at speeds not given`);
  return words.join(", ");
}

/** A provider's service over one group in a hexagon: the fastest tiers its homes get, a bar of the hexagon's homes it reaches, and their share. */
export function MeterLine({
  offer,
  coverage,
  of,
}: {
  offer: TierOffer;
  coverage: Coverage;
  of: number;
}) {
  const top = fastestOf(offer);
  return (
    <div className={METER_LINE}>
      <Over group={offer.group} lowLatency={offer.lowLatency} />
      <span className="tabular-nums">{tierSpeed(top.down, top.up)}</span>
      <span className={BAR_ROOM}>
        <CoverageMeter
          match={coverage.match}
          miss={coverage.miss}
          open={coverage.open}
          of={of}
        />
      </span>
      <span className="sr-only">{splitWords(coverage)}</span>
      <span className="text-right tabular-nums">
        {shortPercent(offer.homes, of)}
      </span>
    </div>
  );
}

/** A line with a note where a bar would be: an address's offer, a provider nearby, a satellite one. */
export function NoteLine({
  group,
  lowLatency,
  speed,
  note,
}: {
  group: Group | null;
  lowLatency: boolean;
  speed: string;
  note: string;
}) {
  return (
    <div className={NOTE_LINE}>
      <Over group={group} lowLatency={lowLatency} />
      <span className="tabular-nums">{speed}</span>
      <span className="text-right text-muted-foreground tabular-nums">
        {note}
      </span>
    </div>
  );
}

/**
 * The homes an older answer gives no speeds for, past its fastest: slower,
 * by how much it doesn't say. Marked in outline unless they surely match.
 */
function UnreportedLine({ unreported }: { unreported: Unreported }) {
  return (
    <div className={NOTE_LINE}>
      <span />
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={
            unreported.matches
              ? "size-1.5 shrink-0 rounded-full bg-meter-match"
              : "size-1.5 shrink-0 rounded-full ring-1 ring-meter-miss ring-inset"
          }
        />
        Slower
        <span className="sr-only">
          {unreported.matches ? ", matches your filters" : ", speeds not given"}
        </span>
      </span>
      <span className="text-right text-muted-foreground tabular-nums">
        {homesWord(unreported.homes)}
      </span>
    </div>
  );
}

/** Each pair of tiers an offer's homes reach, marked by whether it matches the filters, with how many homes reach it. */
export function PairLines({ coverage }: { coverage: Coverage }) {
  return (
    <div className="flex flex-col gap-1 pb-1">
      {coverage.pairs.map((pair) => (
        <div key={`${pair.down}/${pair.up}`} className={NOTE_LINE}>
          <span />
          <span className="flex items-center gap-1.5 tabular-nums">
            <span
              aria-hidden="true"
              className={
                pair.matches
                  ? "size-1.5 shrink-0 rounded-full bg-meter-match"
                  : "size-1.5 shrink-0 rounded-full bg-meter-miss"
              }
            />
            {tierSpeed(pair.down, pair.up)}
            <span className="sr-only">
              {pair.matches ? ", matches your filters" : ", doesn't match"}
            </span>
          </span>
          <span className="text-right text-muted-foreground tabular-nums">
            {homesWord(pair.homes)}
          </span>
        </div>
      ))}
      {coverage.unreported && (
        <UnreportedLine unreported={coverage.unreported} />
      )}
    </div>
  );
}
