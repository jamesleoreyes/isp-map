import { slotMask } from "./profile.ts";
import type { Group } from "./tech.ts";

/** The technology choices the filter bar offers. Satellite covers both orbits. */
export const TECH_CHOICES = [
  "fiber",
  "cable",
  "fixedWireless",
  "dsl",
  "satellite",
] as const;

export type TechChoice = (typeof TECH_CHOICES)[number];

export const TECH_CHOICE_LABELS: Record<TechChoice, string> = {
  fiber: "Fiber",
  cable: "Cable",
  fixedWireless: "Fixed wireless",
  dsl: "DSL",
  satellite: "Satellite",
};

const CHOICE_GROUPS: Record<TechChoice, readonly Group[]> = {
  fiber: ["fiber"],
  cable: ["cable"],
  fixedWireless: ["fixedWireless"],
  dsl: ["dsl"],
  satellite: ["leoSatellite", "geoSatellite"],
};

/** What the map is asked to show. */
export type Filter = {
  /** The technologies that count. */
  tech: TechChoice[];
  /** The slowest download that counts, as a tier: 1 (any) to 6 (2 Gig). */
  down: number;
  /** The slowest upload that counts, as a tier: 0 (any) to 5 (500). */
  up: number;
  /** Leave out high-latency service: geostationary satellite, and DSL or fixed wireless reported so. */
  lowLatency: boolean;
  /** One ISP's slug, or null for any ISP. */
  isp: string | null;
};

const DEFAULTS: Filter = {
  tech: ["fiber", "cable", "fixedWireless", "dsl"],
  down: 3,
  up: 3,
  lowLatency: false,
  isp: null,
};

/** The FCC's broadband benchmark, 100/20, on the ground. */
export const DEFAULT_FILTER: Readonly<Filter> = Object.freeze(DEFAULTS);

/** The profile slots a filter counts, as a bit mask for bb_match. */
export function filterMask(filter: Filter): number {
  const groups = filter.tech.flatMap((choice) => CHOICE_GROUPS[choice]);
  return slotMask(groups, filter.lowLatency);
}

/** The minimum upload tier for bb_match: "any" upload is tier 0. */
export function filterMinUp(filter: Filter): number {
  return Math.max(0, filter.up);
}

/** The minimum download tier for bb_match: "any" download still needs an offer. */
export function filterMinDown(filter: Filter): number {
  return Math.max(1, filter.down);
}
