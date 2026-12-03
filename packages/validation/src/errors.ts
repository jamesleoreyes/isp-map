import { z } from "zod/mini";

/**
 * Every error the API gives. An error answers
 * `{ status: "error", code, error, message, details? }`: the HTTP status
 * again, the name in capitals, a sentence, and anything more.
 */
export const API_ERRORS = {
  invalidRequest: {
    code: 400,
    error: "INVALID_REQUEST",
    message: "The request isn't one the API can answer.",
  },
  unreadable: {
    code: 400,
    error: "UNREADABLE",
    message: "The request's body couldn't be read.",
  },
  forbidden: {
    code: 403,
    error: "FORBIDDEN",
    message: "The API answers only at api.ispmapus.com.",
  },
  notFound: {
    code: 404,
    error: "NOT_FOUND",
    message: "There is nothing at this address.",
  },
  unknownVintage: {
    code: 404,
    error: "UNKNOWN_VINTAGE",
    message: "No data release is loaded by that name.",
  },
  unknownIsp: {
    code: 404,
    error: "UNKNOWN_ISP",
    message: "No internet provider goes by that name in this release.",
  },
  tooLarge: {
    code: 413,
    error: "TOO_LARGE",
    message: "The request's body is larger than any request needs.",
  },
  rateLimited: {
    code: 429,
    error: "RATE_LIMITED",
    message: "Too many requests. Wait a moment and try again.",
  },
  internal: {
    code: 500,
    error: "INTERNAL",
    message: "Something went wrong on our side.",
  },
  noData: {
    code: 503,
    error: "NO_DATA",
    message: "No data release is live yet.",
  },
  busy: {
    code: 503,
    error: "BUSY",
    message: "The map is busy. Try again in a moment.",
  },
} as const;

export type ApiErrorKind = keyof typeof API_ERRORS;

export const apiErrorSchema = z.object({
  status: z.literal("error"),
  code: z.number(),
  error: z.string(),
  message: z.string(),
  details: z.optional(z.record(z.string(), z.unknown())),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export function apiError(
  kind: ApiErrorKind,
  details?: Record<string, unknown>,
): ApiError {
  const { code, error, message } = API_ERRORS[kind];
  return {
    status: "error",
    code,
    error,
    message,
    ...(details ? { details } : {}),
  };
}
