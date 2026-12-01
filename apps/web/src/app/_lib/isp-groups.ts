import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";

/** One choice in the ISP picker. Satellite providers report nearly everywhere, so they have no layer to pick. */
export type IspItem = {
  slug: string | null;
  name: string;
  detail?: string;
  satellite?: boolean;
};

export type IspGroup = { value: string; label?: string; items: IspItem[] };

export const ANY_ISP: IspItem = { slug: null, name: "Any provider" };

const NEARBY = 6;
const COUNT = new Intl.NumberFormat("en-US");

type Isp = IspsAnswer[number];

/** Who serves the map's view, the most homes there first. */
function nearbyItems(byId: Map<number, Isp>, area: AreaIspsAnswer): IspItem[] {
  return area
    .flatMap((row) => {
      const isp = byId.get(row.id);
      if (!isp || isp.isSatellite) return [];
      const detail = `${COUNT.format(row.homes)} homes in view`;
      return [{ slug: isp.slug, name: isp.name, detail }];
    })
    .slice(0, NEARBY);
}

/** Every other ground ISP. Two that share a name are told apart by their homes. */
function otherItems(isps: IspsAnswer, shown: Set<string | null>): IspItem[] {
  const named = new Map<string, number>();
  for (const isp of isps) named.set(isp.name, (named.get(isp.name) ?? 0) + 1);
  return isps
    .filter((isp) => !isp.isSatellite && !shown.has(isp.slug))
    .map((isp) =>
      (named.get(isp.name) ?? 0) > 1
        ? {
            slug: isp.slug,
            name: isp.name,
            detail: `${COUNT.format(isp.homes)} homes in all`,
          }
        : { slug: isp.slug, name: isp.name },
    );
}

/**
 * The picker's groups: any provider; who serves the map's view; every other
 * ground ISP; and satellite, which is listed but can't be picked.
 */
export function pickerGroups(
  isps: IspsAnswer,
  area: AreaIspsAnswer,
): IspGroup[] {
  const nearby = nearbyItems(new Map(isps.map((isp) => [isp.id, isp])), area);
  const others = otherItems(isps, new Set(nearby.map((item) => item.slug)));
  const satellite = isps
    .filter((isp) => isp.isSatellite)
    .map((isp) => ({
      slug: isp.slug,
      name: isp.name,
      detail: "Reported nearly everywhere, so not drawn",
      satellite: true,
    }));
  const groups: IspGroup[] = [
    { value: "any", items: [ANY_ISP] },
    { value: "nearby", label: "In this area", items: nearby },
    {
      value: "others",
      label: nearby.length > 0 ? "Every other provider" : "Every provider",
      items: others,
    },
    { value: "satellite", label: "Satellite", items: satellite },
  ];
  return groups.filter((group) => group.items.length > 0);
}
