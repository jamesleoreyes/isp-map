/**
 * ISPs are the FCC's providers, by provider id, which stays the same from
 * one release to the next. Their names come from the brand each reports
 * for the most homes, tidied by cleanProviderName, unless a curated name
 * below says better. Curate a name when the tidied one isn't what the
 * provider calls itself on its own site: a legal entity people don't know
 * ("Windstream North Carolina, LLC"), the name of what it sells, or one too
 * like another provider's. A load keeps each provider's slug, so a new name
 * never moves an ISP's address.
 */
export const PROVIDER_NAMES: Readonly<Record<number, string>> = {
  130071: "Armstrong", // ArmstrongUtilitiesInc
  130116: "Watch Communications", // W A T C H TV
  130254: "altafiber", // altafiber Network Solutions
  130534: "GCI", // GCI Communication Corp.
  130804: "Mediacom", // Mediacom Xtream, what it sells
  131081: "Metronet", // Vexus Fiber, a brand Metronet bought
  131302: "C Spire", // C Spire Wireless
  131400: "Unwired Ltd", // tidied, "Unwired", as unWired Broadband reads
  131413: "Kinetic by Windstream", // Windstream's companies, state by state
  131480: "WOW!", // WOW Internet, Cable & Phone
  150290: "Neptuno", // Neptuno Media
  190425: "Sonic", // Sonic Telecom, LLC
  190504: "ALLO Fiber", // Allo Communications LLC
  260003: "Bertram Internet", // Bertram Communications
  290004: "AtLink", // Atlink Services
  340001: "VTX1 Internet", // VTX Communications, LLC
  340070: "Point Broadband", // Point Broadband Fiber Holding LLC
  370141: "Wi-Fiber", // Tristate Wi-Fi by Wi-Fiber, Phoenix Internet
  370151: "AeroNet Wireless", // Aeronet Wireless Broadband LLC
  390155: "DMwireless", // DM Wireless LLC
  430176: "Wisper Internet", // Wisper ISP, LLC
};

// What a reported name ends with that isn't the brand: its legal form, or a
// holding company's "Holdings". A period before it is an abbreviation's, as
// in "Natural G.C. INC", so it stays.
const LEGAL_SUFFIX =
  /,?\s+(?:llc|l\.l\.c|inc|incorporated|corp|corporation|co|comp|company|lp|l\.p|ltd|holdings?)\.?$/i;

// A brand spelled out a letter at a time: "W A T C H TV".
const SPACED_LETTERS = /\b(?:[A-Z] ){2,}[A-Z]\b/g;

// Words run together with the legal form on the end: "ArmstrongUtilitiesInc".
const GLUED_SUFFIX = /^((?:[A-Z][a-z]+){2,})(?:Inc|Llc|LLC|Corp|Co)$/;

/** "ArmstrongUtilitiesInc" → "Armstrong Utilities"; any other word as it is. */
function unglue(word: string): string {
  const words = GLUED_SUFFIX.exec(word)?.[1];
  return words ? words.replace(/([a-z])([A-Z])/g, "$1 $2") : word;
}

// Words that join the others: lower case when a name in capitals is tidied,
// past the first word, as in "City of Valparaiso".
const JOINING = new Set([
  "a",
  "an",
  "and",
  "at",
  "by",
  "for",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
]);

/** A word we keep in capitals when a name in capitals is tidied: TDS, AT&T, O.P.E.N. */
function isAcronym(word: string): boolean {
  const letters = word.replace(/[^A-Za-z]/g, "").length;
  return letters <= 3 || /^(?:[A-Za-z]\.)+$/.test(word);
}

/** "BROADBAND" → "Broadband", "TRI-CO" → "Tri-Co", "OF" → "of", "TV" → "TV". */
function titleWord(word: string, index: number): string {
  const lower = word.toLowerCase();
  if (JOINING.has(lower) && index > 0) return lower;
  if (isAcronym(word) && !JOINING.has(lower)) return word;
  return lower.replace(/(^|[-/])([a-z])/g, (start: string) =>
    start.toUpperCase(),
  );
}

/**
 * "UNITED STATES CELLULAR CORPORATION" → "United States Cellular";
 * "Viasat Inc" → "Viasat"; "W A T C H TV" → "Watch TV";
 * "Point Broadband Fiber Holding LLC" → "Point Broadband Fiber".
 */
export function cleanProviderName(raw: string): string {
  let name = raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(SPACED_LETTERS, (letters) => letters.replaceAll(" ", ""))
    .split(" ")
    .map(unglue)
    .join(" ");
  for (let i = 0; i < 3 && LEGAL_SUFFIX.test(name); i++) {
    name = name.replace(LEGAL_SUFFIX, "").trim();
  }
  // Words in capitals are tidied, but one word alone is the brand's own
  // spelling: GVTC, TWIN.
  const letters = name.replace(/[^A-Za-z]/g, "");
  const shouted = letters.length > 3 && letters === letters.toUpperCase();
  if (shouted && name.includes(" ")) {
    name = name.split(" ").map(titleWord).join(" ");
  }
  return name || raw.trim();
}

/** The name an ISP goes by: its curated name, or its tidied reported one. */
export function providerName(providerId: number, reported: string): string {
  return PROVIDER_NAMES[providerId] ?? cleanProviderName(reported);
}

/** "AT&T" → "at-t", "Kinetic by Windstream" → "kinetic-by-windstream". */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
