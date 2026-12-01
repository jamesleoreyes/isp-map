import assert from "node:assert/strict";
import { test } from "node:test";
import type { IspsAnswer } from "@isp-map/validation";
import { ANY_ISP, pickerGroups } from "./isp-groups.ts";

const isp = (id: number, name: string, isSatellite = false) => ({
  id,
  name,
  slug: name.toLowerCase(),
  homes: 1000 - id,
  groups: [],
  isSatellite,
});

const ISPS: IspsAnswer = [
  isp(1, "Spectrum"),
  isp(2, "Ripple"),
  isp(3, "Starlink", true),
  isp(4, "Lumos"),
];

test("the picker puts who serves the view first, then the rest, then satellite", () => {
  const groups = pickerGroups(ISPS, [
    { id: 4, homes: 1200 },
    { id: 3, homes: 9000 },
  ]);
  assert.deepEqual(
    groups.map((group) => [group.label, group.items.map((item) => item.name)]),
    [
      [undefined, ["Any provider"]],
      ["In this area", ["Lumos"]],
      ["Every other provider", ["Spectrum", "Ripple"]],
      ["Satellite", ["Starlink"]],
    ],
  );
  assert.equal(groups[1]?.items[0]?.detail, "1,200 homes in view");
  assert.equal(groups[3]?.items[0]?.satellite, true);
});

test("with nobody in view, every ground provider is one group", () => {
  const groups = pickerGroups(ISPS, []);
  assert.deepEqual(
    groups.map((group) => group.label),
    [undefined, "Every provider", "Satellite"],
  );
  assert.equal(groups[0]?.items[0], ANY_ISP);
});

test("two providers that share a name are told apart by their homes", () => {
  const twins = [
    { ...isp(5, "Star Communications"), slug: "star-5", homes: 26087 },
    { ...isp(6, "Star Communications"), slug: "star-6", homes: 10588 },
  ];
  const others = pickerGroups([...ISPS, ...twins], [])[1]?.items ?? [];
  assert.deepEqual(
    others
      .filter((item) => item.name === "Star Communications")
      .map((item) => item.detail),
    ["26,087 homes in all", "10,588 homes in all"],
  );
  assert.equal(
    others.find((item) => item.name === "Spectrum")?.detail,
    undefined,
  );
});
