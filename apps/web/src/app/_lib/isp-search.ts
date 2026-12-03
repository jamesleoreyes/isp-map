/**
 * Finding a provider by its name as people type it: without accents, case,
 * spaces or punctuation, so "att" finds AT&T, "tmobile" finds T-Mobile and
 * "telefonica" finds Telefónica. An "&" reads as "and" too, in the name and
 * in the search, so "at and t" finds AT&T and "smith & sons" finds Smith
 * and Sons.
 */

/** Text as a search reads it: its letters and digits alone, unaccented, in lower case. */
export function searchKey(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Text as written, and with each "&" read as "and", when that differs. */
function keysOf(text: string): readonly string[] {
  const plain = searchKey(text);
  const spoken = searchKey(text.replaceAll("&", " and "));
  return spoken === plain ? [plain] : [plain, spoken];
}

// Each name's keys, worked out once: a search asks after every name.
const NAMES = new Map<string, readonly string[]>();

function nameKeys(name: string): readonly string[] {
  let keys = NAMES.get(name);
  if (!keys) {
    keys = keysOf(name);
    NAMES.set(name, keys);
  }
  return keys;
}

// The last search's keys, since it's matched against each name in turn.
let lastQuery = "";
let lastKeys: readonly string[] = [];

function queryKeys(query: string): readonly string[] {
  if (query !== lastQuery) {
    lastQuery = query;
    lastKeys = keysOf(query).filter((key) => key !== "");
  }
  return lastKeys;
}

/**
 * Whether a provider's name holds what's typed, read as above. A search
 * with no letters or digits in it matches every name.
 */
export function matchesName(name: string, query: string): boolean {
  const wanted = queryKeys(query);
  if (wanted.length === 0) return true;
  const keys = nameKeys(name);
  return wanted.some((key) => keys.some((own) => own.includes(key)));
}
