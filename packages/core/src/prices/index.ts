import type { ProviderPrices } from "../pricing.ts";
import { CAROLINAS } from "./carolinas.ts";
import { NATIONAL } from "./national.ts";

/**
 * Every provider whose broadband labels the site has read, by FCC provider
 * id: its plans as the labels state them, where they were read, and when.
 * Prices change, so each says the day it was checked.
 */
export const PRICES: readonly ProviderPrices[] = [...NATIONAL, ...CAROLINAS];
