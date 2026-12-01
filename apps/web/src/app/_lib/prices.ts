import {
  type Filter,
  type Group,
  type LabeledPlan,
  type ProviderPrices,
  planMeets,
  quotedPlan,
} from "@isp-map/core";

/** The plan a provider's price is quoted from, whether it meets the filter, and the label it's from. */
export type Quote = { plan: LabeledPlan; meets: boolean; source: string };

/** Why a provider misses the filter or the price limit: too slow, too dear, or something else. */
export type Miss = "speed" | "price" | "other";

/** A provider's price in these groups, if its labels have been read. */
export function quoteFor(
  prices: ProviderPrices | undefined,
  filter: Filter,
  groups: readonly Group[],
): Quote | null {
  const quoted = prices ? quotedPlan(prices, filter, groups) : null;
  return prices && quoted ? { ...quoted, source: prices.source } : null;
}

/**
 * Whether one of a provider's plans in these groups meets the filter at
 * the limit or under it. Null when there's no limit, or no plan of its
 * meets the filter at all, so its price can't be judged.
 */
export function withinLimit(
  prices: ProviderPrices | undefined,
  filter: Filter,
  groups: readonly Group[],
  limit: number | null,
): boolean | null {
  if (limit === null || !prices) return null;
  const meeting = prices.plans.filter(
    (plan) => groups.includes(plan.group) && planMeets(plan, filter),
  );
  if (meeting.length === 0) return null;
  return meeting.some((plan) => plan.monthly <= limit);
}

/** How a provider misses: its service, at any speed or only at this one, or its price. */
export function missOf(
  meets: boolean,
  meetsAtAnySpeed: boolean,
  within: boolean | null,
): Miss | null {
  if (!meets) return meetsAtAnySpeed ? "speed" : "other";
  return within === false ? "price" : null;
}

const DOLLARS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "$55", "$49.99". */
export function dollars(amount: number): string {
  return DOLLARS.format(amount);
}

/** A quote as a panel writes it: "From $55/mo", and what an introductory price becomes. */
export function quoteText(quote: Quote): { price: string; terms: string } {
  const { name, monthly, upTo, intro } = quote.plan;
  const price =
    upTo === undefined
      ? `${dollars(monthly)}/mo`
      : `${dollars(monthly)}–${dollars(upTo)}/mo`;
  const terms = [`for ${name}`];
  if (upTo !== undefined) terms.push("by area");
  if (intro) {
    terms.push(`then ${dollars(intro.after)}/mo after ${intro.months} months`);
  }
  return { price, terms: terms.join(", ") };
}
