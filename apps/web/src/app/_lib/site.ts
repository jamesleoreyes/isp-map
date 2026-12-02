/**
 * What the site is called, what it says of itself, and where it lives. The
 * address is the one set for the site, or else the production address
 * Vercel gives every deploy, previews included, or else the dev server's.
 * Each variable is read by its full name, as Next needs.
 */
export const SITE = {
  name: "ISP Map",
  title: "ISP Map: home internet across the US",
  tagline:
    "What share of homes can get the internet you want, anywhere in the US",
  description:
    "See what share of homes can get the internet service you want, anywhere in the US, from the FCC's broadband data.",
  url: siteUrl(),
};

function siteUrl(): string {
  const set = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (set) return set;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}

/**
 * Whether search engines may index the site: on the production deploy
 * only. Previews and development ask them to stay out.
 */
export const INDEXED = process.env.VERCEL_ENV === "production";
