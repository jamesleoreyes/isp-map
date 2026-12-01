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
  /**
   * The ISPs that count, by slug, in order and each once; none means every
   * provider. A home counts if any of them meets the rest of the filter.
   */
  isps: string[];
};

/** The most ISPs one filter names. */
export const MAX_FILTER_ISPS = 10;

const DEFAULTS: Filter = {
  tech: ["fiber", "cable", "fixedWireless", "dsl"],
  down: 3,
  up: 3,
  lowLatency: false,
  isps: [],
};

/** The FCC's broadband benchmark, 100/20, on the ground. */
export const DEFAULT_FILTER: Readonly<Filter> = Object.freeze(DEFAULTS);

/** The technology groups a filter counts. */
export function filterGroups(filter: Filter): Group[] {
  return filter.tech.flatMap((choice) => CHOICE_GROUPS[choice]);
}

/** The profile slots a filter counts, as a bit mask for bb_match. */
export function filterMask(filter: Filter): number {
  return slotMask(filterGroups(filter), filter.lowLatency);
}

/** The minimum upload tier for bb_match: "any" upload is tier 0. */
export function filterMinUp(filter: Filter): number {
  return Math.max(0, filter.up);
}

/** The minimum download tier for bb_match: "any" download still needs an offer. */
export function filterMinDown(filter: Filter): number {
  return Math.max(1, filter.down);
}
