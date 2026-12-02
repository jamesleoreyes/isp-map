/**
 * Each provider's logo the site keeps in public/providers, by FCC provider
 * id. Every one is the provider's own square icon, from its own site, and
 * public/providers/SOURCES.md says where each came from. A provider with
 * no logo here is marked with its initials, on a tint of its own.
 */
export const LOGOS: Readonly<Record<number, string>> = {
  130077: "130077.png", // AT&T
  470022: "470022.png", // Brightspeed
  130926: "130926.png", // Carolina West Wireless
  360014: "360014.png", // CarolinaConnect
  131125: "131125.png", // Comporium
  130360: "130360.svg", // Cox
  130258: "130258.png", // Frontier
  240041: "240041.png", // Google Fiber
  130620: "130620.png", // HTC
  130627: "130627.png", // HughesNet
  131413: "131413.png", // Kinetic
  300191: "300191.png", // Lumos
  130370: "130370.png", // Optimum
  350091: "350091.png", // Skyrunner
  130235: "130235.png", // Spectrum
  430076: "430076.png", // Starlink
  130403: "130403.png", // T-Mobile
  131425: "131425.png", // Verizon
  290111: "290111.png", // Viasat
  410114: "410114.png", // Vyve
  131459: "131459.svg", // West Carolina (WCTEL)
  131480: "131480.png", // WOW!
  130317: "130317.png", // Xfinity
};

/** Where a provider's logo is served, if the site keeps one. */
export function providerLogo(id: number): string | null {
  const file = LOGOS[id];
  return file ? `/providers/${file}` : null;
}

// The tints initials sit on (packages/ui's marks.css), each a plain string
// so Tailwind finds it.
const TINTS = [
  "bg-mark-1 text-mark-1-ink",
  "bg-mark-2 text-mark-2-ink",
  "bg-mark-3 text-mark-3-ink",
  "bg-mark-4 text-mark-4-ink",
  "bg-mark-5 text-mark-5-ink",
  "bg-mark-6 text-mark-6-ink",
  "bg-mark-7 text-mark-7-ink",
  "bg-mark-8 text-mark-8-ink",
] as const;

/**
 * The tint a provider's initials sit on, the same for it everywhere: the
 * top three bits of its id's Fibonacci hash, so ids close together, as a
 * state's providers' are, spread across the eight.
 */
export function providerTint(id: number): string {
  return TINTS[Math.imul(id, 0x9e3779b1) >>> 29] ?? TINTS[0];
}

// Words that say what a provider is, not which: left out of its initials
// after the first word, which always counts, as in Service Electric.
const GENERIC = new Set([
  "and",
  "broadband",
  "by",
  "cable",
  "communication",
  "communications",
  "cooperative",
  "coop",
  "fiber",
  "fibre",
  "holding",
  "holdings",
  "internet",
  "isp",
  "net",
  "network",
  "networks",
  "of",
  "phone",
  "service",
  "services",
  "solutions",
  "systems",
  "technologies",
  "technology",
  "telecom",
  "telecommunications",
  "telephone",
  "tv",
  "wireless",
  "wisp",
]);

/** A word in capitals, kept whole: TDS, HTC, AT&T, IT&E. */
function isAcronym(word: string): boolean {
  const letters = word.replaceAll("&", "").length;
  return /^[A-Z0-9][A-Z0-9&]*[A-Z0-9]$/.test(word) && letters <= 3;
}

/**
 * A provider's initials: "Spectrum" → "S", "Mediacom Xtream" → "MX",
 * "TDS Telecom" → "TDS", "Rise Broadband" → "R".
 */
export function providerInitials(name: string): string {
  const [first = "", ...rest] = name
    .split(/[\s/–.,-]+/)
    .map((word) => word.replace(/[^A-Za-z0-9&]/g, ""))
    .filter((word) => /[A-Za-z0-9]/.test(word) && !/^the$/i.test(word));
  if (isAcronym(first)) return first;
  const second = rest.find((word) => !GENERIC.has(word.toLowerCase()));
  if (!second) return first.slice(0, 1).toUpperCase();
  return `${first[0]}${second[0]}`.toUpperCase();
}
