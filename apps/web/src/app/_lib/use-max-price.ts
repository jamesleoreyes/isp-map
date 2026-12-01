"use client";

import { PRICE_LIMITS } from "@isp-map/core";
import { parseAsNumberLiteral, useQueryState } from "nuqs";

/**
 * The most a month the panels' providers may cost, kept in the page's
 * address as price=50, 75 or 100; none unless it says so. It sorts the
 * providers, never the map's colors, since a price isn't tied to a place.
 */
export function useMaxPrice() {
  return useQueryState("price", parseAsNumberLiteral(PRICE_LIMITS));
}
