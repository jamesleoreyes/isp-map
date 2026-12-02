import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_FILTER, type Filter } from "@isp-map/core";
import { applyPreset, isPreset, PRESETS } from "./presets.ts";

const preset = (id: string) => {
  const found = PRESETS.find((p) => p.id === id);
  assert.ok(found, id);
  return found;
};

describe("presets", () => {
  it("names the map's opening filter Broadband", () => {
    assert.ok(isPreset({ ...DEFAULT_FILTER }, preset("broadband")));
    assert.equal(
      PRESETS.filter((p) => isPreset({ ...DEFAULT_FILTER }, p)).length,
      1,
    );
  });

  it("keeps the providers already chosen", () => {
    const filter: Filter = { ...DEFAULT_FILTER, isps: ["att"] };
    const next = applyPreset(filter, preset("fiber"));
    assert.deepEqual(next.isps, ["att"]);
    assert.deepEqual(next.tech, ["fiber"]);
    assert.ok(isPreset(next, preset("fiber")));
  });

  it("matches the technologies in any order", () => {
    const gigabit = applyPreset({ ...DEFAULT_FILTER }, preset("gigabit"));
    const shuffled = { ...gigabit, tech: [...gigabit.tech].reverse() };
    assert.ok(isPreset(shuffled, preset("gigabit")));
  });

  it("isn't on once any part of the service differs", () => {
    const calls = applyPreset({ ...DEFAULT_FILTER }, preset("calls"));
    assert.ok(!isPreset({ ...calls, lowLatency: false }, preset("calls")));
    assert.ok(!isPreset({ ...calls, tech: ["fiber"] }, preset("calls")));
  });

  it("never shares a preset's lists with the filter it sets", () => {
    const next = applyPreset({ ...DEFAULT_FILTER }, preset("any"));
    next.tech.push("satellite");
    assert.equal(preset("any").service.tech.includes("satellite"), false);
  });
});
