import { onlineManager, type QueryClient } from "@tanstack/react-query";
import type { cellQuery } from "./api";

export type PrefetchEvent = "cell_prefetch_started" | "cell_prefetch_used";
type CellQuery = ReturnType<typeof cellQuery>;

/** Only explicit selections can claim a hover's request, once per cache entry. */
function createCellPrefetch(
  client: QueryClient,
  count: (event: PrefetchEvent) => void,
) {
  const cache = client.getQueryCache();
  const completed = new WeakMap<object, number>();
  let active: { key: object; used: boolean } | undefined;

  async function start(options: CellQuery) {
    if (active || !onlineManager.isOnline()) return;
    const query = cache.build(client, { queryKey: options.queryKey });
    if (query.state.fetchStatus !== "idle" || query.state.data !== undefined)
      return;
    const flight = { key: query, used: false };
    active = flight;
    try {
      const promise = client.fetchQuery({
        ...options,
        // A click that joins the request gets the site's usual single retry.
        retry: (attempt) => flight.used && attempt < 1,
      });
      count("cell_prefetch_started");
      await promise;
      if (!flight.used) completed.set(query, query.state.dataUpdateCount);
    } catch {
      // A later click can retry through its own query.
    } finally {
      active = undefined;
    }
  }

  function select({ queryKey }: CellQuery) {
    const query = cache.find({ queryKey, exact: true });
    if (!query) return;
    if (
      active?.key === query &&
      !active.used &&
      query.state.fetchStatus === "fetching"
    ) {
      active.used = true;
    } else if (
      query.state.fetchStatus !== "idle" ||
      completed.get(query) !== query.state.dataUpdateCount
    ) {
      return;
    }
    completed.delete(query);
    count("cell_prefetch_used");
  }
  return { start, select };
}

// The query cache survives client-side navigation away from the map and back.
const trackers = new WeakMap<
  QueryClient,
  ReturnType<typeof createCellPrefetch>
>();

export function cellPrefetchFor(
  client: QueryClient,
  count: (event: PrefetchEvent) => void,
) {
  let tracker = trackers.get(client);
  if (!tracker) {
    tracker = createCellPrefetch(client, count);
    trackers.set(client, tracker);
  }
  return tracker;
}
