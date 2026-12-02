"use client";

import { Analytics } from "@vercel/analytics/next";
import { pathOnly } from "../_lib/visits";

/**
 * Counts visits with Vercel Web Analytics, which is told each page's path
 * alone (pathOnly). It draws nothing. On the dev server its script only
 * logs what it would send to the browser's console, and sends nothing.
 */
export function CountVisits() {
  return <Analytics beforeSend={pathOnly} />;
}
