// Answers that cost the database a query of many cells: tiles and the ISPs
// in a view. Each is built once however many ask for it at once, a few at a
// time, and never for callers who have all gone.

import { type Answer, refusal } from "../answer.ts";
import { type Gate, Refused } from "./gate.ts";
import type { SingleFlight } from "./single-flight.ts";

/** How long a build waited for its turn, queried, and took to make its answer, in ms. */
export type Timing = {
  queueMs: number;
  dbMs: number;
  buildMs: number;
  snapshotMs?: number;
  snapshotWaitMs?: number;
  fallback?: string;
};

/** What a build makes: its value, and how long its query and the rest took. */
export type Made<T> = { value: T } & Omit<Timing, "queueMs">;

/** A build's value, its timing, and whether this caller waited on another's build. */
export type Built<T> = { value: T; timing: Timing; shared: boolean };

export type Builds = { gate: Gate; flights: SingleFlight };

/** How long a refused caller is asked to wait before it tries again, in seconds. */
const RETRY_AFTER = 2;

/** Builds `key` with `make`, or waits on the build of it already going. */
export async function buildOnce<T>(
  builds: Builds,
  key: string,
  make: () => Promise<Made<T>>,
  signal?: AbortSignal,
): Promise<Built<T>> {
  if (signal?.aborted) throw new Refused("gone");
  const { result, shared } = builds.flights.join(
    key,
    (gone, markStarted) => {
      const asked = performance.now();
      return builds.gate.run(async () => {
        markStarted();
        const queueMs = performance.now() - asked;
        const { value, ...timing } = await make();
        return {
          value,
          timing: { queueMs, ...timing },
        };
      }, gone);
    },
    signal,
  );
  const { value, timing } = await result;
  return { value, timing, shared };
}

/** The answer to a caller whose build got no turn. */
export function refusedAnswer(refused: Refused): Answer {
  // Nobody is left to read it; the log says the caller went.
  if (refused.why === "gone") return { ...refusal("busy"), outcome: "gone" };
  return {
    ...refusal("busy", { retryAfter: RETRY_AFTER }),
    outcome: `busy:${refused.why}`,
    retryAfter: RETRY_AFTER,
  };
}

/** A build's timing as a Server-Timing header, for a browser's network panel. */
export function serverTiming({
  queueMs,
  dbMs,
  buildMs,
  snapshotMs,
  snapshotWaitMs,
}: Timing): string {
  const dur = (ms: number) => ms.toFixed(1);
  const extra =
    (snapshotMs === undefined ? "" : `, snapshot;dur=${dur(snapshotMs)}`) +
    (snapshotWaitMs === undefined
      ? ""
      : `, snapshotWait;dur=${dur(snapshotWaitMs)}`);
  return `queue;dur=${dur(queueMs)}, db;dur=${dur(dbMs)}, build;dur=${dur(buildMs)}${extra}`;
}

/**
 * Runs `query`, then `finish` on what it found. The query's time is dbMs;
 * everything else since `started` is buildMs.
 */
export async function timed<Q, T>(
  query: () => Promise<Q>,
  finish: (found: Q) => T | Promise<T>,
  started = performance.now(),
): Promise<Made<T>> {
  const asked = performance.now();
  const found = await query();
  const dbMs = performance.now() - asked;
  const value = await finish(found);
  return { value, dbMs, buildMs: performance.now() - started - dbMs };
}
