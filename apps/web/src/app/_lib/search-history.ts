"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const KEY = "isp-map:searches";

/** How many searches the browser keeps. */
export const SEARCHES_MAX = 5;

/**
 * What someone typed for each place they picked, newest first, kept in
 * this browser only, where the empty search box offers it again. It's
 * their own words, never what Mapbox answered: picking one asks Mapbox
 * afresh. A browser that keeps nothing, in a private window say, has none.
 */
export function readSearches(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(kept)) return [];
    return kept
      .filter((query): query is string => typeof query === "string")
      .slice(0, SEARCHES_MAX);
  } catch {
    return [];
  }
}

function writeSearches(searches: readonly string[]): void {
  try {
    if (searches.length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(searches));
  } catch {
    // A browser that keeps nothing forgets them with the page.
  }
}

/** The searches with `query` put first: once each, whatever its case, and no more than SEARCHES_MAX. */
export function keepSearch(
  searches: readonly string[],
  query: string,
): string[] {
  const text = query.trim();
  if (text === "") return [...searches];
  const same = text.toLowerCase();
  return [
    text,
    ...searches.filter((kept) => kept.toLowerCase() !== same),
  ].slice(0, SEARCHES_MAX);
}

/**
 * The searches kept in this browser, read once the page is in it, and the
 * way to add one or forget them all. Those typed this visit are left out
 * of what it offers, since the places they found are listed already.
 */
export function useSearchHistory() {
  const [searches, setSearches] = useState<string[]>([]);
  const typedNow = useRef(new Set<string>());
  useEffect(() => {
    setSearches(readSearches());
  }, []);
  const keep = useCallback((query: string) => {
    typedNow.current.add(query.trim().toLowerCase());
    setSearches((kept) => {
      const next = keepSearch(kept, query);
      writeSearches(next);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    writeSearches([]);
    setSearches([]);
  }, []);
  const earlier = searches.filter(
    (query) => !typedNow.current.has(query.toLowerCase()),
  );
  return { earlier, keep, clear };
}
