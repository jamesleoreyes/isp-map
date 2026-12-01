/**
 * Each provider's logo the site keeps in public/providers, by FCC provider
 * id. Every one is the provider's own square icon, from its own site, and
 * public/providers/SOURCES.md says where each came from. A provider with
 * no logo here is marked with its initials.
 */
const LOGOS: Readonly<Record<number, string>> = {};

/** Where a provider's logo is served, if the site keeps one. */
export function providerLogo(id: number): string | null {
  const file = LOGOS[id];
  return file ? `/providers/${file}` : null;
}

const ACRONYM = /^[A-Z0-9]{2,3}$/;

/** A provider's initials: "Spectrum" → "S", "Google Fiber" → "GF", "HTC" → "HTC". */
export function providerInitials(name: string): string {
  const words = name
    .split(/[\s/–-]+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter((word) => word !== "");
  const [first = "", second] = words;
  if (!second) {
    return ACRONYM.test(first) ? first : first.slice(0, 1).toUpperCase();
  }
  return `${first[0]}${second[0]}`.toUpperCase();
}
