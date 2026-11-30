import { SLOT_BITS, SLOTS, slotOf } from "./profile.ts";
import { TECH_GROUP_INDEX } from "./tech.ts";

/**
 * SQL written from this package, so the tiers, the slots and the profile's
 * bits are defined once. The pipeline's DuckDB SQL and the database's
 * functions are both written from these, and both have parity tests.
 * Plain SQL that DuckDB and Postgres read alike.
 */

/** A speed column's tier: 1 for any offer, up to the list's length. */
export function tierCaseSql(
  column: string,
  thresholds: readonly number[],
): string {
  const whens: string[] = [];
  for (let i = thresholds.length - 1; i >= 1; i--) {
    whens.push(`WHEN ${column} >= ${thresholds[i]} THEN ${i + 1}`);
  }
  return `(CASE ${whens.join(" ")} ELSE 1 END)`;
}

/** A technology column's group index, or NULL for "Other" and unknown codes. */
export function groupCaseSql(tech: string): string {
  const whens = TECH_GROUP_INDEX.map(
    ([code, group]) => `WHEN ${code} THEN ${group}`,
  );
  return `(CASE ${tech} ${whens.join(" ")} END)`;
}

/** An offer's profile slot, from its technology and latency, as slotOf decides it. */
export function slotCaseSql(tech: string, lowLatency: string): string {
  const whens = TECH_GROUP_INDEX.map(([code]) => {
    const fast = slotOf(code, true);
    const slow = slotOf(code, false);
    const slot =
      fast === slow
        ? String(fast)
        : `(CASE WHEN ${lowLatency} THEN ${fast} ELSE ${slow} END)`;
    return `WHEN ${code} THEN ${slot}`;
  });
  return `(CASE ${tech} ${whens.join(" ")} END)`;
}

/** One slot's tiers moved into their bits; OR them over the slots for a profile. */
export function packBitsSql(down: string, up: string, slot: string): string {
  return `((${down}::BIGINT << (${SLOT_BITS} * ${slot})) | (${up}::BIGINT << (${SLOT_BITS} * ${slot} + 3)))`;
}

function slotDown(p: string, slot: number): string {
  const shift = slot * SLOT_BITS;
  return shift === 0 ? `(${p} & 7)` : `((${p} >> ${shift}) & 7)`;
}

function slotUp(p: string, slot: number): string {
  return `((${p} >> ${slot * SLOT_BITS + 3}) & 7)`;
}

/** bb_match: does any slot in the mask reach both tier floors? As matchesProfile. */
export function bbMatchSql(p = "p", mask = "mask", d = "d", u = "u"): string {
  return SLOTS.map(
    (_, i) =>
      `((${mask} & ${1 << i}) <> 0 AND ${slotDown(p, i)} >= greatest(${d}, 1) AND ${slotUp(p, i)} >= ${u})`,
  ).join("\n    OR ");
}

/** bb_best: the best download tier a slot in the mask reaches with the upload floor. As bestDownTier. */
export function bbBestSql(p = "p", mask = "mask", u = "u"): string {
  const arms = SLOTS.map(
    (_, i) =>
      `CASE WHEN (${mask} & ${1 << i}) <> 0 AND ${slotUp(p, i)} >= ${u} THEN ${slotDown(p, i)} ELSE 0 END`,
  );
  return `greatest(\n    ${arms.join(",\n    ")}\n  )`;
}
