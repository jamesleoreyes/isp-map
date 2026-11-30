/**
 * ISPs are the FCC's providers, by provider id, which stays the same from
 * one release to the next. Their names come from the brand each reports
 * for the most homes, tidied by cleanProviderName, unless a curated name
 * below says better. Curate a name when the reported one is a legal entity
 * people don't know ("Windstream North Carolina, LLC") or wrong for most of
 * its homes. The slug comes from the name, so a curated name also keeps an
 * ISP's address stable when its reported brand changes.
 */
export const PROVIDER_NAMES: Readonly<Record<number, string>> = {
  131413: "Kinetic by Windstream",
  131081: "Metronet",
};

const LEGAL_SUFFIX =
  /[,.]?\s+(?:llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|lp|l\.p|ltd)\.?$/i;

/** A word we keep in capitals when a name in capitals is tidied: TDS, FTC, AT&T. */
function isAcronym(word: string): boolean {
  return word.replace(/[^A-Za-z]/g, "").length <= 3;
}

function titleWord(word: string): string {
  if (isAcronym(word)) return word;
  return word.charAt(0) + word.slice(1).toLowerCase();
}

/** "UNITED STATES CELLULAR CORPORATION" → "United States Cellular"; "Viasat Inc" → "Viasat". */
export function cleanProviderName(raw: string): string {
  let name = raw.trim().replace(/\s+/g, " ");
  for (let i = 0; i < 3 && LEGAL_SUFFIX.test(name); i++) {
    name = name.replace(LEGAL_SUFFIX, "").trim();
  }
  const letters = name.replace(/[^A-Za-z]/g, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) {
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
