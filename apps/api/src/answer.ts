// What a handler answers with. Nothing here knows about Hono: a route turns
// an answer into the response (routes/send.ts).

import { API_ERRORS, type ApiErrorKind, apiError } from "@isp-map/validation";
import type { Timing } from "./lib/builds.ts";

/** The HTTP statuses the API answers with. */
export type Code = 200 | 204 | 400 | 403 | 404 | 413 | 429 | 500 | 503;

export type Answer = {
  code: Code;
  /** The data itself, `{ data, meta }`, or an error. Nothing for a 204. */
  body: object | null;
  /** What became of the request, for the log. */
  outcome?: string;
  /** How long a browser and a CDN may keep the answer, in seconds. */
  maxAge?: number;
  /** When a refused caller may try again, in seconds. */
  retryAfter?: number;
  /** How long a build took, for the log and the Server-Timing header. */
  timing?: Timing;
};

/** One of the API's errors as an answer, with its details if it has any. */
export function refusal(
  kind: ApiErrorKind,
  details?: Record<string, unknown>,
): Answer {
  return {
    code: API_ERRORS[kind].code,
    body: apiError(kind, details),
    outcome: kind,
  };
}

/** A year: what a vintage's answers may be kept for, since a vintage never changes. */
export const FOREVER = 31_536_000;
