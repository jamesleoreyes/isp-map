/**
 * The site's settings, from NEXT_PUBLIC_ variables that Next writes into the
 * page as it builds. Each is read by its full name, which is the only way
 * Next finds them.
 */
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

export const META_PATH = "/v1/meta";

/** A Mapbox public token (pk.…), limited to the site's addresses. */
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

/**
 * Where Better Stack takes the site's errors: the address its "ISP Map
 * site" application gives for Sentry's SDKs. Left out, as on the dev
 * server, no error is kept, loaded for or sent.
 */
export const ERRORS_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

/**
 * What an error report says was running: the commit and the kind of
 * deploy, which Vercel gives its builds of a Next.js project.
 */
export const DEPLOY = {
  commit: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || undefined,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
};
