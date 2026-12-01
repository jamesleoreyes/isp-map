import { type Filter, filterGroups, type ProviderPrices } from "@isp-map/core";
import type { IspGroup } from "./isp-groups.ts";
import { dollars, quoteFor, withinLimit } from "./prices.ts";

/**
 * The picker's groups with each provider's price for the filter, "from
 * $55/mo", leaving out any whose every plan that meets the filter costs
 * more than the limit. A provider with no price on file stays.
 */
export function pricedGroups(
  groups: readonly IspGroup[],
  prices: ReadonlyMap<number, ProviderPrices>,
  filter: Filter,
  limit: number | null,
): IspGroup[] {
  const counted = filterGroups(filter);
  return groups
    .map((group) => ({
      ...group,
      items: group.items.flatMap((item) => {
        const own = prices.get(item.id);
        if (withinLimit(own, filter, counted, limit) === false) return [];
        const quote = quoteFor(own, filter, counted);
        const price = quote?.meets
          ? `from ${dollars(quote.plan.monthly)}/mo`
          : undefined;
        const detail = [item.detail, price].filter(Boolean).join(" · ");
        return [{ ...item, detail: detail || undefined }];
      }),
    }))
    .filter((group) => group.items.length > 0);
}
