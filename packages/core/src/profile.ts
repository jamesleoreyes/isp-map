import { type Group, groupOfTech, TERRESTRIAL_GROUPS } from "./tech.ts";
import { downTier, upTier } from "./tiers.ts";

/**
 * The slots a location's profile is kept in, in bit order: the six groups,
 * then DSL and fixed wireless again for their high-latency offers. Some
 * providers report all their DSL or fixed wireless as high latency, so the
 * low-latency filter needs them apart; geostationary satellite is always
 * high latency. A slot's place here is its place in the bits, shared with
 * the pipeline's SQL and the database's bb_match: never reorder it.
 */
export const SLOTS = [
  { group: "fiber", highLatency: false },
  { group: "cable", highLatency: false },
  { group: "dsl", highLatency: false },
  { group: "fixedWireless", highLatency: false },
  { group: "leoSatellite", highLatency: false },
  { group: "geoSatellite", highLatency: true },
  { group: "dsl", highLatency: true },
  { group: "fixedWireless", highLatency: true },
] as const satisfies readonly { group: Group; highLatency: boolean }[];

/** One slot's six bits: the download tier, then the upload tier. */
export const SLOT_BITS = 6;
const SLOT_SPAN = 2 ** SLOT_BITS;
const TIER_SPAN = 8;

/** 48 bits: a plain number here (exact below 2^53), a bigint in SQL. */
export type Profile = number;

export type Offer = {
  tech: number;
  down: number;
  up: number;
  lowLatency: boolean;
};

export type Tiers = { down: number; up: number };

/** The slot an offer goes in, or null for "Other" (code 0) and codes we don't know. */
export function slotOf(tech: number, lowLatency: boolean): number | null {
  const group = groupOfTech(tech);
  if (group === null) return null;
  const highLatency = SLOTS.findIndex(
    (slot) => slot.group === group && slot.highLatency,
  );
  const main = SLOTS.findIndex((slot) => slot.group === group);
  return !lowLatency && highLatency > main ? highLatency : main;
}

/** The slots a choice of groups counts, leaving out high-latency ones for the low-latency filter. */
export function slotMask(groups: Iterable<Group>, lowLatency: boolean): number {
  const chosen = new Set(groups);
  let mask = 0;
  SLOTS.forEach((slot, i) => {
    if (chosen.has(slot.group) && !(lowLatency && slot.highLatency)) {
      mask |= 1 << i;
    }
  });
  return mask;
}

export const ALL_SLOTS_MASK = 2 ** SLOTS.length - 1;
export const TERRESTRIAL_SLOT_MASK = slotMask(TERRESTRIAL_GROUPS, false);

/** The slots that hold ground service, the only ones kept per ISP. */
export const TERRESTRIAL_SLOTS: readonly number[] = SLOTS.flatMap((slot, i) =>
  (TERRESTRIAL_GROUPS as readonly string[]).includes(slot.group) ? [i] : [],
);

export const SATELLITE_SLOTS: readonly number[] = SLOTS.flatMap((_, i) =>
  TERRESTRIAL_SLOTS.includes(i) ? [] : [i],
);

export function packProfile(tiers: readonly Tiers[]): Profile {
  let profile = 0;
  for (let i = SLOTS.length - 1; i >= 0; i--) {
    const t = tiers[i] ?? { down: 0, up: 0 };
    profile = profile * SLOT_SPAN + t.up * TIER_SPAN + t.down;
  }
  return profile;
}

export function slotTiers(profile: Profile, slot: number): Tiers {
  const bits = Math.floor(profile / SLOT_SPAN ** slot) % SLOT_SPAN;
  return { down: bits % TIER_SPAN, up: Math.floor(bits / TIER_SPAN) };
}

export function unpackProfile(profile: Profile): Tiers[] {
  return SLOTS.map((_, i) => slotTiers(profile, i));
}

/**
 * The profile of a location with these offers: in each slot, the best
 * download tier and the best upload tier of its offers there. Two offers of
 * 1000/35 and 300/300 read as 1000/300; the pipeline's report shows that
 * changes almost no answers.
 */
export function profileFromOffers(offers: Iterable<Offer>): Profile {
  const tiers: Tiers[] = SLOTS.map(() => ({ down: 0, up: 0 }));
  for (const offer of offers) {
    const slot = slotOf(offer.tech, offer.lowLatency);
    const t = slot === null ? undefined : tiers[slot];
    if (t === undefined) continue;
    t.down = Math.max(t.down, downTier(offer.down));
    t.up = Math.max(t.up, upTier(offer.up));
  }
  return packProfile(tiers);
}

/** Whether any slot in the mask reaches both tiers. The database's bb_match makes the same test. */
export function matchesProfile(
  profile: Profile,
  mask: number,
  minDown: number,
  minUp: number,
): boolean {
  const down = Math.max(minDown, 1);
  for (let i = 0; i < SLOTS.length; i++) {
    if ((mask & (1 << i)) === 0) continue;
    const t = slotTiers(profile, i);
    if (t.down >= down && t.up >= minUp) return true;
  }
  return false;
}

/** The best download tier any slot in the mask reaches with at least this upload tier, or 0. */
export function bestDownTier(
  profile: Profile,
  mask: number,
  minUp: number,
): number {
  let best = 0;
  for (let i = 0; i < SLOTS.length; i++) {
    if ((mask & (1 << i)) === 0) continue;
    const t = slotTiers(profile, i);
    if (t.down > best && t.up >= minUp) best = t.down;
  }
  return best;
}
