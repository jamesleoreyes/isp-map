import { createHash } from "node:crypto";
import { parseZipName } from "./zips.ts";

/** Which FCC release a build's files are from, as the database names it. */
export type BuildVintage = {
  /** The as-of month, like 2025-06. */
  id: string;
  /** The day the data is as of, like 2025-06-30. */
  asOf: string;
  /** A hash of the file names, which carry their revision dates. */
  fingerprint: string;
};

const MONTHS: Record<string, { month: string; day: string }> = {
  J: { month: "06", day: "30" },
  D: { month: "12", day: "31" },
};

/** The releases files are from, by the as-of code their names carry, like J25. */
export function releasesOf(files: readonly string[]): string[] {
  const codes = files.map((name) => parseZipName(name)?.asOf ?? "unknown");
  return [...new Set(codes)].sort();
}

/** The vintage of a build's files. They must all be from one release. */
export function vintageOfFiles(files: readonly string[]): BuildVintage {
  const codes = releasesOf(files);
  if (codes.length !== 1) {
    throw new Error(
      `A build must come from one release, not ${codes.join(", ")}`,
    );
  }
  const [code = ""] = codes;
  const period = MONTHS[code.charAt(0)];
  const year = Number(code.slice(1));
  if (!period || !Number.isInteger(year)) {
    throw new Error(`Can't read the release "${code}" from the file names`);
  }
  const fullYear = 2000 + year;
  const fingerprint = createHash("sha256")
    .update([...files].sort().join("\n"))
    .digest("hex")
    .slice(0, 16);
  return {
    id: `${fullYear}-${period.month}`,
    asOf: `${fullYear}-${period.month}-${period.day}`,
    fingerprint,
  };
}
