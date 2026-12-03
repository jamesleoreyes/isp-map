import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IspGroup, IspItem } from "./isp-groups.ts";
import { rowsOf } from "./isp-rows.ts";

const isp = (id: number): IspItem => ({
  id,
  slug: `isp-${id}`,
  name: `ISP ${id}`,
});

const GROUPS: IspGroup[] = [
  { value: "nearby", label: "In this area", items: [isp(1), isp(2)] },
  { value: "others", label: "Every other provider", items: [isp(3)] },
  { value: "satellite", label: "Satellite", items: [isp(4)] },
];

describe("rowsOf", () => {
  it("heads each group, ruling off all but the first", () => {
    const { rows } = rowsOf(GROUPS);
    assert.deepEqual(
      rows.map((row) =>
        row.kind === "heading"
          ? `${row.rule ? "—" : ""}${row.label}`
          : row.isp.slug,
      ),
      [
        "In this area",
        "isp-1",
        "isp-2",
        "—Every other provider",
        "isp-3",
        "—Satellite",
        "isp-4",
      ],
    );
  });

  it("counts providers alone, as the combobox does", () => {
    const { rows, count } = rowsOf(GROUPS);
    const indices = rows.flatMap((row) =>
      row.kind === "isp" ? [row.index] : [],
    );
    assert.deepEqual(indices, [0, 1, 2, 3]);
    assert.equal(count, 4);
  });

  it("finds each provider's row by its index", () => {
    const { rows, rowOf } = rowsOf(GROUPS);
    assert.deepEqual(rowOf, [1, 2, 4, 6]);
    rowOf.forEach((at, index) => {
      const row = rows[at];
      assert.equal(row?.kind === "isp" && row.index, index);
    });
  });

  it("leaves out an empty group, and rules off a later one without a label", () => {
    const { rows } = rowsOf([
      { value: "empty", label: "Nothing here", items: [] },
      { value: "first", items: [isp(1)] },
      { value: "second", items: [isp(2)] },
    ]);
    assert.deepEqual(
      rows.map((row) =>
        row.kind === "heading" ? `heading:${row.rule}` : row.isp.slug,
      ),
      ["isp-1", "heading:true", "isp-2"],
    );
  });

  it("keys each row apart from every other", () => {
    const { rows } = rowsOf(GROUPS);
    assert.equal(new Set(rows.map((row) => row.key)).size, rows.length);
  });

  it("has no rows for no groups", () => {
    assert.deepEqual(rowsOf([]), { rows: [], rowOf: [], count: 0 });
  });
});
