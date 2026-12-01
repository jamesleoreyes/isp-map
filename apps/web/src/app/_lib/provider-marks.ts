/**
 * Each provider's logo the site keeps in public/providers, by FCC provider
 * id. Every one is the provider's own square icon, from its own site, and
 * public/providers/SOURCES.md says where each came from. A provider with
 * no logo here is marked with its initials.
 */
const LOGOS: Readonly<Record<number, string>> = {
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
