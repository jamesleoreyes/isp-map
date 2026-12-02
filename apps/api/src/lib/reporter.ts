// Unexpected errors, sent to Better Stack as Sentry's SDK sends them: the
// error's name, message and stack, and where in the API it happened. Never
// anything of the request: no body (a lookup's holds a point), no query, no
// headers and no address. Sentry's own client does the sending, with none
// of the integrations that collect.

import {
  type BaseTransportOptions,
  createStackParser,
  createTransport,
  type DataCollection,
  dedupeIntegration,
  type ErrorEvent,
  linkedErrorsIntegration,
  type Transport,
} from "@sentry/core";
import { nodeStackLineParser, ServerRuntimeClient } from "@sentry/core/server";

/** Where in the API an error happened: its request's id, the method, and the route's pattern. */
export type Where = { requestId: string; method: string; route: string };

/** Sends an unexpected error. Nothing waits for it. */
export type Report = (error: unknown, where: Where) => void;

export type Reporter = {
  report: Report;
  /** Sends what is still on its way, for up to `ms`. */
  close: (ms: number) => Promise<void>;
};

export type ReporterSettings = {
  /** Better Stack's address for the API's errors. Without it, nothing is sent. */
  dsn?: string;
  /** The commit that is running. */
  release?: string;
  environment: string;
  /** What sends each report. Node's fetch, unless given. */
  fetch?: typeof globalThis.fetch;
};

/** Nothing beyond the error itself, whatever an integration could collect. */
const COLLECT_NOTHING: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
  frameContextLines: 0,
};

/** A report that hasn't gone in this long is given up. */
const SEND_TIMEOUT_MS = 10_000;

const QUIET: Reporter = { report: () => {}, close: async () => {} };

export function createReporter(settings: ReporterSettings): Reporter {
  if (!settings.dsn) return QUIET;
  const client = new ServerRuntimeClient({
    dsn: settings.dsn,
    release: settings.release,
    environment: settings.environment,
    platform: "node",
    runtime: { name: "node", version: process.version },
    integrations: [dedupeIntegration(), linkedErrorsIntegration()],
    stackParser: createStackParser(nodeStackLineParser()),
    transport: fetchTransport(settings.fetch ?? globalThis.fetch),
    // Errors alone: no spans, no breadcrumbs, no counts of what was dropped.
    traceLifecycle: "static",
    maxBreadcrumbs: 0,
    sendClientReports: false,
    dataCollection: COLLECT_NOTHING,
    beforeSend: scrub,
  });
  client.init();
  return {
    report: (error, where) => {
      // Its causes are read from the original, as Sentry's own helpers pass it.
      client.captureException(error, {
        originalException: error,
        captureContext: { tags: where },
      });
    },
    close: async (ms) => {
      await client.close(ms);
    },
  };
}

/** Sends each report with fetch, as Sentry's SDKs for other runtimes do. */
function fetchTransport(send: typeof globalThis.fetch) {
  return (options: BaseTransportOptions): Transport =>
    createTransport(options, async ({ body }) => {
      const res = await send(options.url, {
        method: "POST",
        // A report is text. Bytes, which only attachments need, are copied
        // into a buffer of their own, the kind fetch takes.
        body: typeof body === "string" ? body : new Uint8Array(body),
        headers: options.headers,
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      await res.body?.cancel();
      return {
        statusCode: res.status,
        headers: {
          "x-sentry-rate-limits": res.headers.get("X-Sentry-Rate-Limits"),
          "retry-after": res.headers.get("Retry-After"),
        },
      };
    });
}

/** A URL's query and fragment, which may hold what someone searched for. */
const URL_TAIL = /(https?:\/\/[^\s?#"'<>]*)[?#][^\s"'<>]*/gi;
/** A number precise enough to be a point on the map. */
const PRECISE = /-?\b\d{1,3}\.\d{4,}\b/g;

/** Text with no URL's query or fragment, and no number precise enough to place someone. */
export function scrubText(text: string): string {
  return text.replace(URL_TAIL, "$1").replace(PRECISE, "…");
}

/** A report with nothing of the request in it, whatever put it there. */
export function scrub(event: ErrorEvent): ErrorEvent {
  event.request = undefined;
  event.user = undefined;
  event.breadcrumbs = undefined;
  event.extra = undefined;
  event.server_name = undefined;
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }
  return event;
}
