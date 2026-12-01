/**
 * The site's settings, from NEXT_PUBLIC_ variables that Next writes into the
 * page as it builds. Each is read by its full name, which is the only way
 * Next finds them.
 */
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

/** A Mapbox public token (pk.…), limited to the site's addresses. */
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
