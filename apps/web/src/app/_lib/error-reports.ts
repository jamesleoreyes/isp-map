import { ERRORS_DSN } from "./settings.ts";

/** An error from before Sentry's SDK loaded: one thrown, or a promise rejected. */
export type Early = { error: unknown; rejected: boolean };

/** Loads the SDK, as sentry.ts starts it. */
type Load = () => Promise<{
  start: (dsn: string, early: readonly Early[]) => void;
}>;

/** How many early errors are kept for the SDK to send. */
const MOST_EARLY = 10;
/** How long a busy page may keep the SDK waiting. */
const IDLE_WITHIN_MS = 5000;

/**
 * Starts reporting the site's errors to Better Stack, when the settings
 * name where. Sentry's SDK loads once the page is idle, so it never slows
 * the map's start; the errors before then are kept here, and sent once it
 * has loaded. Without the setting nothing is kept, loaded or sent.
 */
export function startReporting(
  dsn = ERRORS_DSN,
  load: Load = () => import("./sentry.ts"),
): void {
  if (!dsn || typeof window === "undefined") return;
  const early: Early[] = [];
  const keep = (error: unknown, rejected: boolean) => {
    if (early.length < MOST_EARLY) early.push({ error, rejected });
  };
  const onError = (event: ErrorEvent) =>
    keep(event.error ?? event.message, false);
  const onRejection = (event: PromiseRejectionEvent) =>
    keep(event.reason, true);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const stop = () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
  whenIdle(() => {
    // Offline, or just after a deploy, the SDK may not load: then nothing
    // is sent, and the page goes on as ever.
    load().then(({ start }) => {
      stop();
      start(dsn, early);
    }, stop);
  });
}

function whenIdle(run: () => void): void {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: IDLE_WITHIN_MS });
  } else {
    setTimeout(run, 1000);
  }
}
