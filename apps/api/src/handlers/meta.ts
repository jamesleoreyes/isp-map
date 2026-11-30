import { groupsOfMask } from "@isp-map/core";
import type { IspsAnswer, MetaAnswer } from "@isp-map/validation";
import { type Answer, FOREVER, refusal } from "../answer.ts";
import type { Deps } from "../context.ts";

/** The live release. The site asks first, then puts its id in every other address. */
export async function meta(deps: Deps): Promise<Answer> {
  const vintage = await deps.vintages.active();
  if (!vintage) return refusal("noData");
  const body: MetaAnswer = {
    vintage: { id: vintage.id, asOf: vintage.asOf },
  };
  return { code: 200, body, maxAge: 60 };
}

/** Every ISP in a release, the most homes first, for the ISP picker. */
export async function isps(deps: Deps, vintageId: string): Promise<Answer> {
  const vintage = await deps.vintages.find(vintageId);
  if (!vintage) return refusal("unknownVintage");
  const list = await deps.vintages.isps(vintage.schema);
  const body: IspsAnswer = list.map((isp) => ({
    id: isp.ispId,
    name: isp.name,
    slug: isp.slug,
    homes: isp.homes,
    groups: groupsOfMask(isp.groupMask),
    isSatellite: isp.isSatellite,
  }));
  return { code: 200, body, maxAge: FOREVER };
}
