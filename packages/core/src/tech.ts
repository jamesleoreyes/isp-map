/** The FCC's technology codes, as its availability files write them. */
export const TECH = {
  other: 0,
  copper: 10,
  cable: 40,
  fiber: 50,
  geoSatellite: 60,
  leoSatellite: 61,
  unlicensedWireless: 70,
  licensedWireless: 71,
  licensedByRuleWireless: 72,
} as const;

export type TechCode = (typeof TECH)[keyof typeof TECH];

/**
 * The six groups the FCC's technologies fall into. A group's place in this
 * list is its bit in a group mask (which groups an ISP offers), shared with
 * the pipeline's SQL: never reorder it. Profiles keep slots, in profile.ts.
 */
export const GROUPS = [
  "fiber",
  "cable",
  "dsl",
  "fixedWireless",
  "leoSatellite",
  "geoSatellite",
] as const;

export type Group = (typeof GROUPS)[number];

export const GROUP_LABELS: Record<Group, string> = {
  fiber: "Fiber",
  cable: "Cable",
  dsl: "DSL",
  fixedWireless: "Fixed wireless",
  leoSatellite: "Low-orbit satellite",
  geoSatellite: "Geostationary satellite",
};

/** The groups that run on the ground. Coverage is kept per ISP for these only. */
export const TERRESTRIAL_GROUPS: readonly Group[] = [
  "fiber",
  "cable",
  "dsl",
  "fixedWireless",
];

export const SATELLITE_GROUPS: readonly Group[] = [
  "leoSatellite",
  "geoSatellite",
];

const GROUP_OF_TECH: Readonly<Record<number, Group>> = {
  [TECH.fiber]: "fiber",
  [TECH.cable]: "cable",
  [TECH.copper]: "dsl",
  [TECH.unlicensedWireless]: "fixedWireless",
  [TECH.licensedWireless]: "fixedWireless",
  [TECH.licensedByRuleWireless]: "fixedWireless",
  [TECH.leoSatellite]: "leoSatellite",
  [TECH.geoSatellite]: "geoSatellite",
};

/** Every technology code that has a group, with the group's index. */
export const TECH_GROUP_INDEX: ReadonlyArray<
  readonly [tech: number, group: number]
> = Object.entries(GROUP_OF_TECH).map(
  ([tech, group]) => [Number(tech), GROUPS.indexOf(group)] as const,
);

/** The group a technology belongs to, or null for "Other" (code 0) and codes we don't know. */
export function groupOfTech(tech: number): Group | null {
  return GROUP_OF_TECH[tech] ?? null;
}

export function groupIndex(group: Group): number {
  return GROUPS.indexOf(group);
}

/** A bit mask of groups: bit i is set for GROUPS[i]. */
export function groupMask(groups: Iterable<Group>): number {
  let mask = 0;
  for (const group of groups) mask |= 1 << groupIndex(group);
  return mask;
}

export function groupsOfMask(mask: number): Group[] {
  return GROUPS.filter((_, i) => (mask & (1 << i)) !== 0);
}

export const TERRESTRIAL_GROUP_MASK = groupMask(TERRESTRIAL_GROUPS);
