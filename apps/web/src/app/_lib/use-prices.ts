"use client";

import type { ProviderPrices } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { pricesQuery } from "./api";

/** Every provider's labeled prices, by FCC provider id; empty until they're in. */
export function usePrices(): ReadonlyMap<number, ProviderPrices> {
  const { data } = useQuery(pricesQuery);
  return useMemo(
    () => new Map((data ?? []).map((prices) => [prices.ispId, prices])),
    [data],
  );
}
