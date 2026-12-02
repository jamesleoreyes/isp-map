/** A character a regular expression would read as more than itself. */
const SPECIAL = /[.*+?^${}()|[\]\\]/g;

/**
 * A site written with one *, standing for letters, digits and hyphens
 * within that one part of its name and never a dot, as Vercel names a
 * project's previews: https://isp-map-*-jameslreyes.vercel.app.
 */
function familyOf(origin: string): RegExp {
  const parts = origin.split("*").map((part) => part.replace(SPECIAL, "\\$&"));
  return new RegExp(`^${parts.join("[a-z0-9-]+")}$`);
}

/**
 * Which sites may make a lookup from a browser: those named, and those a
 * name with a * stands for. Returns the origin to allow, or null.
 */
export function originMatcher(
  allowed: readonly string[],
): (origin: string) => string | null {
  const exact = new Set(allowed.filter((origin) => !origin.includes("*")));
  const families = allowed
    .filter((origin) => origin.includes("*"))
    .map(familyOf);
  return (origin) =>
    exact.has(origin) || families.some((family) => family.test(origin))
      ? origin
      : null;
}
