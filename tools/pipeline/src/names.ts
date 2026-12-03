import { providerName, slugify } from "@isp-map/core";
import type { IspValues } from "@isp-map/db";

/**
 * Names the ISPs of a build and gives each a slug, unique among them. A
 * provider the live vintage has keeps the slug it had there, by its id,
 * so a link that names it keeps working when its name changes. Any other
 * takes its name's, or that with its id where a provider kept it or
 * another shares it. A provider that's gone frees its slug.
 */
export function namedIsps(
  rows: readonly Record<string, unknown>[],
  kept: ReadonlyMap<number, string>,
): IspValues[] {
  const isps = rows.map((row) => {
    const ispId = Number(row.isp_id);
    const name = providerName(ispId, String(row.reported_name));
    return {
      ispId,
      name,
      slug: kept.get(ispId) ?? (slugify(name) || `isp-${ispId}`),
      reportedName: String(row.reported_name),
      homes: Number(row.homes),
      groupMask: Number(row.group_mask),
      isSatellite: Boolean(row.is_satellite),
    };
  });
  const keeps = (isp: IspValues) => kept.has(isp.ispId);
  const held = new Set(isps.filter(keeps).map((isp) => isp.slug));
  const seen = new Map<string, number>();
  for (const isp of isps.filter((isp) => !keeps(isp))) {
    seen.set(isp.slug, (seen.get(isp.slug) ?? 0) + 1);
  }
  return isps.map((isp) =>
    !keeps(isp) && (held.has(isp.slug) || (seen.get(isp.slug) ?? 0) > 1)
      ? { ...isp, slug: `${isp.slug}-${isp.ispId}` }
      : isp,
  );
}
