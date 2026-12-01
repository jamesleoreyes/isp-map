"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ColorBy } from "./map-colors";

const CHOICES = ["share", "best"] as const satisfies readonly ColorBy[];

/** What the map's colors stand for when the page's address doesn't say. */
export const DEFAULT_COLOR_BY = "share" satisfies ColorBy;

/** What the map's colors stand for, kept in the page's address; the share of homes unless it says color=best. */
export function useColorBy() {
  return useQueryState(
    "color",
    parseAsStringLiteral(CHOICES).withDefault(DEFAULT_COLOR_BY),
  );
}
