/**
 * Each provider's logo the site keeps in public/providers, by FCC provider
 * id. Every one is the provider's own square icon, from its own site, and
 * public/providers/SOURCES.md says where each came from. A provider with
 * no logo here is marked with its initials, on a tint of its own.
 */
export const LOGOS: Readonly<Record<number, string>> = {
  370151: "370151.png", // AeroNet
  330004: "330004.png", // AirFiber WISP
  190504: "190504.png", // ALLO Fiber
  130254: "130254.png", // altafiber
  130071: "130071.png", // Armstrong
  130079: "130079.png", // Astound
  130077: "130077.png", // AT&T
  290004: "290004.png", // AtLink
  290016: "290016.png", // Believe Broadband
  260003: "260003.png", // Bertram
  170012: "170012.png", // Bluesky
  280001: "280001.png", // Breezeline
  470022: "470022.png", // Brightspeed
  320018: "320018.png", // Brown Dog Networks
  300025: "300025.png", // Bug Tussel
  131302: "131302.png", // C Spire
  270020: "270020.png", // Cal.net
  130926: "130926.png", // Carolina West Wireless
  360014: "360014.png", // CarolinaConnect
  130228: "130228.png", // CenturyLink
  170001: "170001.png", // Claro
  131125: "131125.png", // Comporium
  430114: "430114.png", // Conexon Connect
  130360: "130360.svg", // Cox
  390155: "390155.png", // DMwireless
  130999: "130999.png", // Docomo Pacific
  360030: "360030.png", // Etheric Networks
  470028: "470028.png", // EverFast Fiber
  460032: "460032.png", // Ezee Fiber
  130335: "130335.png", // Fidium Fiber
  130258: "130258.png", // Frontier
  130534: "130534.png", // GCI
  240056: "240056.png", // GigFire
  131181: "131181.png", // Glo Fiber
  131378: "131378.png", // GoNetspeed
  240041: "240041.png", // Google Fiber
  320047: "320047.png", // Greenlight Networks
  130620: "130620.png", // HTC
  130627: "130627.png", // HughesNet
  290065: "290065.png", // isp.net
  131413: "131413.png", // Kinetic
  130741: "130741.png", // Liberty
  300191: "300191.png", // Lumos
  130804: "130804.png", // Mediacom
  190236: "190236.png", // Mercury Fiber
  131081: "131081.png", // Metronet
  130821: "130821.png", // Midco
  150290: "150290.png", // Neptuno
  290010: "290010.png", // Nextlink
  130370: "130370.png", // Optimum
  340070: "340070.png", // Point Broadband
  330002: "330002.png", // Service Electric
  350091: "350091.png", // Skyrunner
  190425: "190425.png", // Sonic
  130235: "130235.png", // Spectrum
  430076: "430076.png", // Starlink
  130403: "130403.png", // T-Mobile
  131310: "131310.png", // TDS
  131016: "131016.png", // TWN Communications
  460087: "460087.png", // unWired Broadband
  131400: "131400.png", // Unwired Ltd
  131425: "131425.png", // Verizon
  290111: "290111.png", // Viasat
  340001: "340001.png", // VTX1
  410114: "410114.png", // Vyve
  131459: "131459.svg", // West Carolina (WCTEL)
  370141: "370141.png", // Wi-Fiber
  430176: "430176.png", // Wisper
  131480: "131480.png", // WOW!
  130317: "130317.png", // Xfinity
  420173: "420173.png", // Ziply Fiber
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
