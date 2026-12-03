import type { IspGroup, IspItem } from "./isp-groups.ts";

/**
 * A row of the provider picker's list: a group's heading, ruled off from
 * the group above it, or a provider. A provider's index counts providers
 * alone, across the groups, as the combobox counts them, so what it
 * highlights and the row drawn for it agree.
 */
export type IspRow =
  | { kind: "heading"; key: string; label: string | undefined; rule: boolean }
  | { kind: "isp"; key: string; isp: IspItem; index: number };

export type IspRows = {
  rows: IspRow[];
  /** The row each provider is drawn in, by its index. */
  rowOf: number[];
  /** How many providers are listed. */
  count: number;
};

/**
 * The groups as rows, so the list can draw only the ones in its window.
 * A group with nothing in it has no row; a later group without a label
 * still has its rule.
 */
export function rowsOf(groups: readonly IspGroup[]): IspRows {
  const rows: IspRow[] = [];
  const rowOf: number[] = [];
  for (const group of groups) {
    if (group.items.length === 0) continue;
    const rule = rows.length > 0;
    if (group.label || rule) {
      rows.push({
        kind: "heading",
        key: `group:${group.value}`,
        label: group.label,
        rule,
      });
    }
    for (const isp of group.items) {
      rowOf.push(rows.length);
      rows.push({ kind: "isp", key: isp.slug, isp, index: rowOf.length - 1 });
    }
  }
  return { rows, rowOf, count: rowOf.length };
}
