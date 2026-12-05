import { track } from "@vercel/analytics";
import type { BeforeSendEvent } from "@vercel/analytics/next";
import type { PrefetchEvent } from "./cell-prefetch";

/**
 * An event for Vercel Web Analytics, its URL cut to the page's path. Its
 * script sends the whole address otherwise, and the query holds the map's
 * view and the filters, so they and any hash go before it leaves the
 * browser. The rest of the event is sent as it was.
 */
export function pathOnly(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: event.url.replace(/[?#].*/, "") };
}

/** These occurrence counts have no properties. Preview and local builds skip them. */
export function countPrefetch(event: PrefetchEvent) {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") track(event);
}
